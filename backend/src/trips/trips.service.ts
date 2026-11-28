import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthUser } from '../common/auth-user';
import { StripeService } from '../payments/stripe.service';
import type { CreateBookingDto, CreateTripDto } from './dto/trip.dto';

/** How long a card booking keeps its seats while the passenger pays. */
const LOCK_MINUTES = 10;
export const BOARDING_OPEN_MIN = 60;
/** A confirmed booking can no longer be cancelled this close to departure. */
const CANCEL_LIMIT_MIN = 30;

/** SQL: a booking that currently takes seats (alias bk). Expired locks do not count. */
const TAKES_SEATS = `(bk.status IN ('confirmed', 'used')
                      OR (bk.status = 'locked' AND bk.lock_expires_at > NOW()))`;

@Injectable()
export class TripsService {
  private readonly logger = new Logger(TripsService.name);

  constructor(
    @InjectDataSource() private dataSource: DataSource,
    private stripe: StripeService,
  ) {}

  findAll() {
    return this.dataSource.query(`
      SELECT
        t.id,
        v.plate,
        u.first_name || ' ' || u.last_name AS driver,
        dp.rating_avg::float AS rating,
        os.city AS "from",
        ds.city AS "to",
        to_char(t.scheduled_departure, 'YYYY-MM-DD') AS date,
        to_char(t.scheduled_departure, 'HH24:MI') AS time,
        to_char(t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute', 'HH24:MI') AS eta,
        r.fare::float AS price,
        t.seats_total AS "seatsTotal",
        t.seats_total - COALESCE(b.booked, 0)::int AS "seatsLeft",
        CASE
          WHEN t.status IN ('cancelled', 'arrived') THEN t.status
          WHEN NOW() >= t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute' THEN 'arrived'
          WHEN NOW() >= t.scheduled_departure THEN 'departed'
          ELSE t.status
        END AS status,
        COALESCE(p.latitude, os.latitude) AS latitude,
        COALESCE(p.longitude, os.longitude) AS longitude
      FROM trips t
      JOIN vehicles v ON v.id = t.vehicle_id
      JOIN users u ON u.id = v.driver_id
      JOIN driver_profiles dp ON dp.user_id = u.id
      JOIN routes r ON r.id = t.route_id
      JOIN stations os ON os.id = r.origin_station_id
      JOIN stations ds ON ds.id = r.destination_station_id
      LEFT JOIN LATERAL (
        SELECT SUM(bk.seats) AS booked
        FROM bookings bk
        WHERE bk.trip_id = t.id AND ${TAKES_SEATS}
      ) b ON TRUE
      LEFT JOIN LATERAL (
        SELECT tp.latitude, tp.longitude
        FROM trip_positions tp
        WHERE tp.trip_id = t.id
        ORDER BY tp.recorded_at DESC
        LIMIT 1
      ) p ON TRUE
      WHERE t.status <> 'cancelled'
        AND (
          t.status IN ('boarding', 'departed')
          OR NOW() < t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute'
        )
      ORDER BY t.scheduled_departure
    `);
  }

  findDriverTrips(user: AuthUser) {
    return this.dataSource.query(
      `SELECT t.id, t.status, t.seats_total AS "seatsTotal",
              to_char(t.scheduled_departure, 'YYYY-MM-DD"T"HH24:MI') AS "scheduledDeparture",
              to_char(t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute', 'HH24:MI') AS eta,
              to_char(t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute', 'HH24:MI') AS eta,
              (NOW() >= t.scheduled_departure - $2::int * INTERVAL '1 minute') AS "canBoard",
              to_char(t.scheduled_departure - $2::int * INTERVAL '1 minute', 'DD/MM/YYYY à HH24:MI') AS "boardingOpensAt",
              v.id AS "vehicleId", v.plate,
              os.city AS "from", ds.city AS "to",
              t.seats_total - COALESCE(b.booked, 0)::int AS "seatsLeft",
              COALESCE(details.bookings, '[]'::json) AS bookings
       FROM trips t
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN routes r ON r.id = t.route_id
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       LEFT JOIN LATERAL (
         SELECT SUM(bk.seats) AS booked FROM bookings bk
         WHERE bk.trip_id = t.id AND ${TAKES_SEATS}
       ) b ON TRUE
       LEFT JOIN LATERAL (
         SELECT json_agg(json_build_object(
           'id', bk.id,
           'passenger', COALESCE(u.first_name || ' ' || u.last_name, 'Client guichet'),
           'seats', bk.seats,
           'status', bk.status,
           'paymentMethod', bk.payment_method,
           'totalPrice', bk.total_price::float
         ) ORDER BY bk.created_at) AS bookings
         FROM bookings bk
         LEFT JOIN users u ON u.id = bk.passenger_id
         WHERE bk.trip_id = t.id AND bk.status <> 'cancelled'
           AND (bk.status <> 'locked' OR bk.lock_expires_at > NOW())
       ) details ON TRUE
       WHERE v.driver_id = $1 ORDER BY t.scheduled_departure DESC`,
       [user.id, BOARDING_OPEN_MIN],
    );
  }

  /**
   * A route is the same trip in both directions (same distance, duration and fare).
   * Finds the route for origin -> destination; if only destination -> origin exists,
   * a mirrored copy is created, so a driver can leave from either station.
   */
  private async resolveRoute(
    originId: number,
    destinationId: number,
  ): Promise<{ id: number; durationMin: number }> {
    const [exact] = await this.dataSource.query(
      `SELECT id, base_duration_min AS "durationMin" FROM routes
       WHERE origin_station_id = $1 AND destination_station_id = $2`,
      [originId, destinationId],
    );
    if (exact) return exact;

    const [reverse] = await this.dataSource.query(
      `SELECT distance_km, base_duration_min, fare FROM routes
       WHERE origin_station_id = $2 AND destination_station_id = $1`,
      [originId, destinationId],
    );
    if (!reverse) {
      throw new NotFoundException(
        'Aucun trajet n’est défini entre ces deux stations. Demandez à l’administrateur de l’ajouter.',
      );
    }
    await this.dataSource.query(
      `INSERT INTO routes (origin_station_id, destination_station_id, distance_km, base_duration_min, fare)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (origin_station_id, destination_station_id) DO NOTHING`,
      [originId, destinationId, reverse.distance_km, reverse.base_duration_min, reverse.fare],
    );
    const [created] = await this.dataSource.query(
      `SELECT id, base_duration_min AS "durationMin" FROM routes
       WHERE origin_station_id = $1 AND destination_station_id = $2`,
      [originId, destinationId],
    );
    return created;
  }

  async create(user: AuthUser, dto: CreateTripDto) {
    const [profile] = await this.dataSource.query(`SELECT status FROM driver_profiles WHERE user_id = $1`, [user.id]);
    if (profile?.status !== 'approved') {
      throw new ForbiddenException('Votre compte chauffeur doit être approuvé par l’administrateur avant de créer un départ.');
    }
    const [vehicle] = await this.dataSource.query(
      `SELECT id, capacity FROM vehicles WHERE id = $1 AND driver_id = $2 AND status = 'active'`,
      [dto.vehicleId, user.id],
    );
    if (!vehicle) throw new ForbiddenException('Ce véhicule ne vous appartient pas ou est inactif.');
    if (dto.originStationId === dto.destinationStationId) {
      throw new BadRequestException('Le départ et la destination doivent être différents.');
    }
    const stations = await this.dataSource.query(`SELECT id FROM stations WHERE id = ANY($1::int[])`, [
      [dto.originStationId, dto.destinationStationId],
    ]);
    if (stations.length !== 2) throw new NotFoundException('Station introuvable.');

    const seatsTotal = dto.seatsTotal ?? vehicle.capacity;
    if (seatsTotal > vehicle.capacity) {
      throw new BadRequestException('Le nombre de places dépasse la capacité du véhicule.');
    }

    const [{ future }] = await this.dataSource.query(`SELECT $1::timestamp > NOW() AS future`, [dto.scheduledDeparture]);
    if (!future) throw new BadRequestException('L’heure de départ doit être dans le futur.');

    const route = await this.resolveRoute(dto.originStationId, dto.destinationStationId);

    // one vehicle cannot do two trips at the same time
    const [overlap] = await this.dataSource.query(
      `SELECT t.id FROM trips t JOIN routes r ON r.id = t.route_id
       WHERE t.vehicle_id = $1 AND t.status IN ('waiting', 'boarding', 'departed')
         AND $2::timestamp < t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute'
         AND t.scheduled_departure < $2::timestamp + $3::int * INTERVAL '1 minute'`,
      [dto.vehicleId, dto.scheduledDeparture, route.durationMin],
    );
    if (overlap) throw new BadRequestException('Ce véhicule a déjà un départ prévu sur ce créneau horaire.');

    const [trip] = await this.dataSource.query(
      `INSERT INTO trips (vehicle_id, route_id, seats_total, scheduled_departure)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [dto.vehicleId, route.id, seatsTotal, dto.scheduledDeparture],
    );
    // the louage joins the departure queue of its station, for this destination (first in, first out)
    await this.dataSource.query(
      `INSERT INTO queue_entries (station_id, destination_station_id, vehicle_id, trip_id, position, status)
       VALUES ($1, $2, $3, $4,
               COALESCE((SELECT MAX(position) FROM queue_entries
                         WHERE station_id = $1 AND destination_station_id = $2
                           AND status IN ('waiting', 'called')), 0) + 1,
               'waiting')`,
      [dto.originStationId, dto.destinationStationId, dto.vehicleId, trip.id],
    );
    return this.findOne(trip.id);
  }

  async updateStatus(user: AuthUser, id: number, status: string) {
    await this.dataSource.transaction(async (tx) => {
      const trip = await this.loadTripForStatus(tx, id);
      if (trip.driverId !== user.id) throw new ForbiddenException('Ce louage ne vous appartient pas.');
      await this.transition(tx, trip, status);
    });
    return this.findOne(id);
  }

  /** Locks a trip row and loads what is needed to change its status (driver, manager, simulator). */
  async loadTripForStatus(tx: EntityManager, id: number) {
    const [trip] = await tx.query(
      `SELECT t.id, t.status, v.driver_id AS "driverId", r.origin_station_id AS "originStationId",
              (NOW() < t.scheduled_departure - $2::int * INTERVAL '1 minute') AS "tooEarly",
              to_char(t.scheduled_departure - $2::int * INTERVAL '1 minute', 'DD/MM/YYYY à HH24:MI') AS "opensAt"
       FROM trips t
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN routes r ON r.id = t.route_id
       WHERE t.id = $1 FOR UPDATE OF t`,
      [id, BOARDING_OPEN_MIN],
    );
    if (!trip) throw new NotFoundException('Louage introuvable.');
    return trip as { id: number; status: string; driverId: number; originStationId: number; tooEarly: boolean; opensAt: string };
  }

  /** Validates and applies a status change. Same rules for the driver and the station manager. */
  async transition(tx: EntityManager, trip: { id: number; status: string; tooEarly: boolean; opensAt: string }, status: string) {
    const allowed: Record<string, string[]> = {
      waiting: ['boarding', 'cancelled'],
      boarding: ['departed', 'cancelled'],
      departed: ['arrived'],
      arrived: [],
      cancelled: [],
    };
    if (!allowed[trip.status]?.includes(status)) {
      throw new BadRequestException(`Transition impossible : ${trip.status} vers ${status}.`);
    }
    // boarding can only open shortly before the scheduled departure
    // (departed and arrived are only reachable after boarding, so they are covered too)
    if (status === 'boarding' && trip.tooEarly) {
      throw new BadRequestException(
        `L'embarquement ouvre ${BOARDING_OPEN_MIN} minutes avant le départ (à partir du ${trip.opensAt}).`,
      );
    }
    const timestamp = status === 'departed' ? 'departed_at' : status === 'arrived' ? 'arrived_at' : null;
    await tx.query(`UPDATE trips SET status = $1${timestamp ? `, ${timestamp} = NOW()` : ''} WHERE id = $2`, [
      status,
      trip.id,
    ]);
    await this.applyStatusEffects(tx, trip.id, status);
  }

  /** What a new trip status changes for its bookings and for the station queue. */
  async applyStatusEffects(tx: EntityManager, tripId: number, status: string) {
    if (status === 'boarding') {
      await tx.query(`UPDATE queue_entries SET status = 'called' WHERE trip_id = $1 AND status = 'waiting'`, [tripId]);
    } else {
      await tx.query(`UPDATE queue_entries SET status = 'left' WHERE trip_id = $1 AND status <> 'left'`, [tripId]);
    }

    if (status === 'cancelled') {
      // the driver cancels the trip: every booking is cancelled and card payments are refunded
      const bookings = await tx.query(
        `SELECT id FROM bookings WHERE trip_id = $1 AND status IN ('locked', 'confirmed') FOR UPDATE`,
        [tripId],
      );
      for (const b of bookings) await this.cancelAndRefund(tx, b.id, false);
    } else if (status === 'departed') {
      // unpaid card bookings can no longer be paid once the louage has left
      await tx.query(`UPDATE bookings SET status = 'cancelled' WHERE trip_id = $1 AND status = 'locked'`, [tripId]);
    } else if (status === 'arrived') {
      await tx.query(`UPDATE bookings SET status = 'used' WHERE trip_id = $1 AND status = 'confirmed'`, [tripId]);
    }
  }

  async book(user: AuthUser, tripId: number, dto: CreateBookingDto) {
    const paymentMethod = dto.paymentMethod;
    return this.dataSource.transaction(async (tx) => {
      await tx.query(`UPDATE bookings SET status = 'cancelled' WHERE status = 'locked' AND lock_expires_at <= NOW()`);
      const [trip] = await tx.query(
        `SELECT t.id, t.status, t.scheduled_departure <= NOW() AS started,
                t.seats_total AS "seatsTotal", r.fare::float AS fare
         FROM trips t JOIN routes r ON r.id = t.route_id WHERE t.id = $1 FOR UPDATE OF t`,
        [tripId],
      );
      if (!trip) throw new NotFoundException('Louage introuvable.');
      if (!['waiting', 'boarding'].includes(trip.status)) {
        throw new BadRequestException('Ce louage n’accepte plus de réservations.');
      }
      if (trip.status === 'waiting' && trip.started) {
        throw new BadRequestException('La période de réservation de ce louage est terminée.');
      }
      const [{ used }] = await tx.query(
        `SELECT COALESCE(SUM(seats), 0)::int AS used FROM bookings
         WHERE trip_id = $1 AND status IN ('locked', 'confirmed', 'used')`,
        [tripId],
      );
      const available = trip.seatsTotal - used;
      if (available <= 0) throw new BadRequestException('Ce louage est complet.');
      if (dto.seats > available) throw new BadRequestException(`Il ne reste que ${available} place(s).`);

      const isCard = paymentMethod === 'card';
      const total = dto.seats * trip.fare;
      const [booking] = await tx.query(
        `INSERT INTO bookings
           (trip_id, passenger_id, seats, status, payment_method, payment_status, total_price, lock_expires_at)
         VALUES ($1, $2, $3, $4, $5, 'pending', $6,
                 CASE WHEN $7::boolean THEN NOW() + $8::int * INTERVAL '1 minute' ELSE NULL END)
         RETURNING id, qr_token AS "qrToken", status, payment_method AS "paymentMethod",
                   payment_status AS "paymentStatus", total_price::float AS "totalPrice",
                   lock_expires_at AS "lockExpiresAt"`,
        [tripId, user.id, dto.seats, isCard ? 'locked' : 'confirmed', paymentMethod, total, isCard, LOCK_MINUTES],
      );
      if (isCard) {
        await tx.query(`INSERT INTO payments (booking_id, amount, status) VALUES ($1, $2, 'pending')`, [
          booking.id,
          total,
        ]);
      }
      return { ...booking, paymentRequired: isCard, lockMinutes: LOCK_MINUTES };
    });
  }

  async myBookings(user: AuthUser) {
    await this.dataSource.query(
      `UPDATE bookings SET status = 'cancelled' WHERE status = 'locked' AND lock_expires_at <= NOW()`,
    );
    return this.dataSource.query(
      `SELECT b.id, b.seats, b.status, b.payment_method AS "paymentMethod",
              b.payment_status AS "paymentStatus", b.total_price::float AS "totalPrice",
              b.qr_token AS "qrToken", b.lock_expires_at AS "lockExpiresAt",
              to_char(b.created_at, 'DD/MM/YYYY HH24:MI') AS "createdAt",
              u.first_name AS "passengerFirstName", u.last_name AS "passengerLastName",
              u.email AS "passengerEmail", u.phone AS "passengerPhone",
              t.id AS "tripId", t.status AS "tripStatus",
              to_char(t.scheduled_departure, 'YYYY-MM-DD') AS date,
              to_char(t.scheduled_departure, 'HH24:MI') AS time,
              os.city AS "from", ds.city AS "to", v.plate,
              -- the passenger can still cancel (the seat goes back to the louage)
              (b.status IN ('locked', 'confirmed')
               AND t.status IN ('waiting', 'boarding')
               AND (b.status = 'locked'
                    OR t.scheduled_departure > NOW() + $2::int * INTERVAL '1 minute')) AS "canCancel",
              -- the trip is over (or on the road): only the receipt remains
              (b.status IN ('used', 'no_show', 'cancelled')
               OR t.status IN ('departed', 'arrived', 'cancelled')
               OR (t.status = 'waiting' AND t.scheduled_departure <= NOW())) AS "isPast",
              -- ratings (F27): trip finished, passenger travelled, not rated yet
              (b.status IN ('confirmed', 'used')
               AND (t.status = 'arrived'
                    OR (t.status <> 'cancelled'
                        AND NOW() >= t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute'))
               AND NOT EXISTS (SELECT 1 FROM reviews rv WHERE rv.trip_id = t.id AND rv.passenger_id = b.passenger_id)
              ) AS "canReview",
              (SELECT rv.rating FROM reviews rv WHERE rv.trip_id = t.id AND rv.passenger_id = b.passenger_id) AS "myRating",
              -- incident reports (F28): trip started, not reported yet
              (b.status IN ('confirmed', 'used')
               AND (t.status IN ('departed', 'arrived')
                    OR (t.status <> 'cancelled' AND NOW() >= t.scheduled_departure))
               AND NOT EXISTS (SELECT 1 FROM reports rp WHERE rp.trip_id = t.id AND rp.reporter_id = b.passenger_id)
              ) AS "canReport",
              EXISTS (SELECT 1 FROM reports rp WHERE rp.trip_id = t.id AND rp.reporter_id = b.passenger_id) AS "reported"
       FROM bookings b
       JOIN trips t ON t.id = b.trip_id
       JOIN routes r ON r.id = t.route_id
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN users u ON u.id = b.passenger_id
       WHERE b.passenger_id = $1 ORDER BY b.created_at DESC`,
      [user.id, CANCEL_LIMIT_MIN],
    );
  }

  async cancelBooking(user: AuthUser, bookingId: number) {
    return this.dataSource.transaction(async (tx) => {
      const [booking] = await tx.query(
        `SELECT b.id, b.status, t.status AS "tripStatus",
                t.scheduled_departure <= NOW() + $3::int * INTERVAL '1 minute' AS "tooLate"
         FROM bookings b JOIN trips t ON t.id = b.trip_id
         WHERE b.id = $1 AND b.passenger_id = $2 FOR UPDATE OF b`,
        [bookingId, user.id, CANCEL_LIMIT_MIN],
      );
      if (!booking) throw new NotFoundException('Réservation introuvable.');
      if (!['locked', 'confirmed'].includes(booking.status)) {
        throw new BadRequestException('Cette réservation ne peut plus être annulée.');
      }
      if (!['waiting', 'boarding'].includes(booking.tripStatus)) {
        throw new BadRequestException('Ce louage est déjà parti ou terminé : annulation impossible.');
      }
      // an unpaid (locked) booking can always be released; a confirmed one needs enough notice
      if (booking.status === 'confirmed' && booking.tooLate) {
        throw new BadRequestException(
          `L'annulation est impossible moins de ${CANCEL_LIMIT_MIN} minutes avant le départ.`,
        );
      }
      const refunded = await this.cancelAndRefund(tx, bookingId, true);
      // seats are not stored anywhere: a cancelled booking simply stops counting, so the seat is free again
      return { ok: true, refunded };
    });
  }

  /** Cancels one booking and refunds it on Stripe if it was paid by card. */
  private async cancelAndRefund(tx: EntityManager, bookingId: number, strict: boolean): Promise<boolean> {
    const [b] = await tx.query(
      `SELECT b.payment_status AS "paymentStatus", b.payment_method AS "paymentMethod",
              (SELECT p.stripe_payment_intent_id FROM payments p
               WHERE p.booking_id = b.id AND p.status = 'succeeded' LIMIT 1) AS "intentId"
       FROM bookings b WHERE b.id = $1`,
      [bookingId],
    );
    let refunded = false;
    if (b.paymentMethod === 'card' && b.paymentStatus === 'paid') {
      try {
        await this.stripe.refund(b.intentId);
        refunded = true;
      } catch (err) {
        // passenger cancelling: stop here so nothing changes and they can retry
        if (strict) throw err;
        // driver cancelling the whole trip: do not keep the seats blocked, keep 'paid' so it can be refunded by hand
        this.logger.error(`Booking ${bookingId} cancelled but refund failed: ${(err as Error).message}`);
      }
    }
    await tx.query(
      `UPDATE bookings SET status = 'cancelled', lock_expires_at = NULL,
              payment_status = CASE WHEN $2::boolean THEN 'refunded' ELSE payment_status END
       WHERE id = $1`,
      [bookingId, refunded],
    );
    if (refunded) await tx.query(`UPDATE payments SET status = 'refunded' WHERE booking_id = $1`, [bookingId]);
    return refunded;
  }

  private findOne(id: number) {
    return this.dataSource
      .query(
        `SELECT t.id, t.status, t.seats_total AS "seatsTotal",
              to_char(t.scheduled_departure, 'YYYY-MM-DD') AS date,
              to_char(t.scheduled_departure, 'HH24:MI') AS time,
              os.city AS "from", ds.city AS "to", v.plate
       FROM trips t JOIN routes r ON r.id = t.route_id
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       JOIN vehicles v ON v.id = t.vehicle_id WHERE t.id = $1`,
        [id],
      )
      .then((rows) => rows[0]);
  }
}