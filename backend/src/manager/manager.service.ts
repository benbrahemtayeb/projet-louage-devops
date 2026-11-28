import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  import { InjectDataSource } from '@nestjs/typeorm';
  import { DataSource } from 'typeorm';
  import type { AuthUser } from '../common/auth-user';
  import { BOARDING_OPEN_MIN, TripsService } from '../trips/trips.service';
  
  /** Only louages leaving soon appear in the queue (and can be called). */
  const QUEUE_HORIZON_HOURS = 12;
  
  type Station = { id: number; name: string; city: string };
  
  @Injectable()
  export class ManagerService {
    constructor(
      @InjectDataSource() private db: DataSource,
      private trips: TripsService,
    ) {}
  
    /** The station run by this manager. */
    private async stationOf(user: AuthUser): Promise<Station> {
      const [station] = await this.db.query(
        `SELECT s.id, s.name, s.city FROM station_managers sm JOIN stations s ON s.id = sm.station_id
         WHERE sm.user_id = $1`,
        [user.id],
      );
      if (!station) throw new ForbiddenException('Aucune station n’est associée à ce compte.');
      return station;
    }
  
    /** The departure queue of the station, one list per destination (first in, first out). */
    async overview(user: AuthUser) {
      const station = await this.stationOf(user);
      await this.db.query(`UPDATE bookings SET status = 'cancelled' WHERE status = 'locked' AND lock_expires_at <= NOW()`);
      const rows = await this.db.query(
        `SELECT q.id, q.position, q.status, t.id AS "tripId", t.status AS "tripStatus",
                ds.id AS "destinationId", ds.city AS "destinationCity",
                v.plate, u.first_name || ' ' || u.last_name AS driver,
                to_char(t.scheduled_departure, 'DD/MM/YYYY') AS date,
                to_char(t.scheduled_departure, 'HH24:MI') AS time,
                t.seats_total AS "seatsTotal",
                t.seats_total - COALESCE(b.booked, 0)::int AS "seatsLeft",
                (NOW() >= t.scheduled_departure - $2::int * INTERVAL '1 minute') AS "canBoard",
                to_char(t.scheduled_departure - $2::int * INTERVAL '1 minute', 'DD/MM/YYYY à HH24:MI') AS "boardingOpensAt",
                COALESCE(w.items, '[]'::json) AS "walkIns"
         FROM queue_entries q
         JOIN trips t ON t.id = q.trip_id
         JOIN vehicles v ON v.id = t.vehicle_id
         JOIN users u ON u.id = v.driver_id
         JOIN stations ds ON ds.id = q.destination_station_id
         LEFT JOIN LATERAL (
           SELECT SUM(bk.seats) AS booked FROM bookings bk
           WHERE bk.trip_id = t.id
             AND (bk.status IN ('confirmed', 'used') OR (bk.status = 'locked' AND bk.lock_expires_at > NOW()))
         ) b ON TRUE
         LEFT JOIN LATERAL (
           SELECT json_agg(json_build_object('id', bk.id, 'seats', bk.seats) ORDER BY bk.id) AS items
           FROM bookings bk WHERE bk.trip_id = t.id AND bk.source = 'walk_in' AND bk.status = 'confirmed'
         ) w ON TRUE
         WHERE q.station_id = $1 AND q.status IN ('waiting', 'called') AND t.status IN ('waiting', 'boarding')
           AND t.scheduled_departure < NOW() + $3::int * INTERVAL '1 hour'
         ORDER BY ds.city, q.position, q.id`,
        [station.id, BOARDING_OPEN_MIN, QUEUE_HORIZON_HOURS],
      );
  
      const byDestination = new Map<number, { destinationId: number; destinationCity: string; entries: typeof rows }>();
      for (const row of rows) {
        if (!byDestination.has(row.destinationId)) {
          byDestination.set(row.destinationId, { destinationId: row.destinationId, destinationCity: row.destinationCity, entries: [] });
        }
        byDestination.get(row.destinationId)!.entries.push(row);
      }
      return { station, queue: [...byDestination.values()] };
    }
  
    /** Calls the next louage of the queue (first in, first out) to boarding. */
    async callNext(user: AuthUser, destinationStationId: number) {
      const station = await this.stationOf(user);
      await this.db.transaction(async (tx) => {
        const [boarding] = await tx.query(
          `SELECT v.plate FROM queue_entries q JOIN trips t ON t.id = q.trip_id JOIN vehicles v ON v.id = t.vehicle_id
           WHERE q.station_id = $1 AND q.destination_station_id = $2 AND q.status = 'called' AND t.status = 'boarding'
           LIMIT 1`,
          [station.id, destinationStationId],
        );
        if (boarding) {
          throw new BadRequestException(
            `Le louage ${boarding.plate} est déjà en cours d'embarquement vers cette destination. Faites-le partir d'abord.`,
          );
        }
        const [next] = await tx.query(
          `SELECT q.trip_id AS "tripId" FROM queue_entries q JOIN trips t ON t.id = q.trip_id
           WHERE q.station_id = $1 AND q.destination_station_id = $2 AND q.status = 'waiting' AND t.status = 'waiting'
             AND t.scheduled_departure < NOW() + $3::int * INTERVAL '1 hour'
           ORDER BY q.position, q.id LIMIT 1`,
          [station.id, destinationStationId, QUEUE_HORIZON_HOURS],
        );
        if (!next) throw new NotFoundException('Aucun louage en attente pour cette destination.');
        const trip = await this.trips.loadTripForStatus(tx, next.tripId);
        await this.trips.transition(tx, trip, 'boarding');
      });
      return this.overview(user);
    }
  
    /** The station manager can open boarding and mark the departure of a louage of his station. */
    async changeStatus(user: AuthUser, tripId: number, status: 'boarding' | 'departed') {
      const station = await this.stationOf(user);
      await this.db.transaction(async (tx) => {
        const trip = await this.trips.loadTripForStatus(tx, tripId);
        if (trip.originStationId !== station.id) {
          throw new ForbiddenException('Ce louage ne part pas de votre station.');
        }
        await this.trips.transition(tx, trip, status);
      });
      return this.overview(user);
    }
  
    /** A passenger without the app buys a seat at the counter: it takes a seat like an online booking. */
    async addWalkIn(user: AuthUser, tripId: number, seats: number) {
      const station = await this.stationOf(user);
      await this.db.transaction(async (tx) => {
        await tx.query(`UPDATE bookings SET status = 'cancelled' WHERE status = 'locked' AND lock_expires_at <= NOW()`);
        const [trip] = await tx.query(
          `SELECT t.id, t.status, t.seats_total AS "seatsTotal", r.fare::float AS fare,
                  r.origin_station_id AS "originId"
           FROM trips t JOIN routes r ON r.id = t.route_id WHERE t.id = $1 FOR UPDATE OF t`,
          [tripId],
        );
        if (!trip) throw new NotFoundException('Louage introuvable.');
        if (trip.originId !== station.id) throw new ForbiddenException('Ce louage ne part pas de votre station.');
        if (!['waiting', 'boarding'].includes(trip.status)) {
          throw new BadRequestException('Ce louage n’accepte plus de passagers.');
        }
        const [{ used }] = await tx.query(
          `SELECT COALESCE(SUM(seats), 0)::int AS used FROM bookings
           WHERE trip_id = $1 AND status IN ('locked', 'confirmed', 'used')`,
          [tripId],
        );
        const available = trip.seatsTotal - used;
        if (available <= 0) throw new BadRequestException('Ce louage est complet.');
        if (seats > available) throw new BadRequestException(`Il ne reste que ${available} place(s).`);
        await tx.query(
          `INSERT INTO bookings (trip_id, passenger_id, seats, status, source, payment_method, payment_status, total_price)
           VALUES ($1, NULL, $2, 'confirmed', 'walk_in', 'on_board', 'paid', $3)`,
          [tripId, seats, seats * trip.fare],
        );
      });
      return this.overview(user);
    }
  
    /** Removes a walk-in seat (counter mistake): the seat is free again. */
    async removeWalkIn(user: AuthUser, bookingId: number) {
      const station = await this.stationOf(user);
      await this.db.transaction(async (tx) => {
        const [b] = await tx.query(
          `SELECT b.id, b.status, b.source, t.status AS "tripStatus", r.origin_station_id AS "originId"
           FROM bookings b JOIN trips t ON t.id = b.trip_id JOIN routes r ON r.id = t.route_id
           WHERE b.id = $1 FOR UPDATE OF b`,
          [bookingId],
        );
        if (!b || b.source !== 'walk_in') throw new NotFoundException('Passager guichet introuvable.');
        if (b.originId !== station.id) throw new ForbiddenException('Ce louage ne part pas de votre station.');
        if (b.status !== 'confirmed' || !['waiting', 'boarding'].includes(b.tripStatus)) {
          throw new BadRequestException('Ce passager ne peut plus être retiré.');
        }
        await tx.query(`UPDATE bookings SET status = 'cancelled', payment_status = 'refunded' WHERE id = $1`, [bookingId]);
      });
      return this.overview(user);
    }
  }