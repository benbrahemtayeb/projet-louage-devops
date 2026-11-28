import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../common/auth-user';
import { CreateReportDto, CreateReviewDto, CreateSupportReportDto } from './reviews.dto';

/** SQL: the trip is over (stored status, or the clock says it must have arrived). */
const TRIP_ARRIVED = `(t.status = 'arrived'
  OR (t.status <> 'cancelled' AND NOW() >= t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute'))`;

/** SQL: the trip has left the station (so an incident may have happened). */
const TRIP_STARTED = `(t.status IN ('departed', 'arrived')
  OR (t.status <> 'cancelled' AND NOW() >= t.scheduled_departure))`;

@Injectable()
export class ReviewsService {
  constructor(@InjectDataSource() private db: DataSource) {}

  /** F27: a passenger rates the driver after a finished trip. */
  async createReview(user: AuthUser, dto: CreateReviewDto) {
    return this.db.transaction(async (tx) => {
      const [trip] = await tx.query(
        `SELECT v.driver_id AS "driverId", ${TRIP_ARRIVED} AS arrived
         FROM trips t
         JOIN routes r ON r.id = t.route_id
         JOIN vehicles v ON v.id = t.vehicle_id
         WHERE t.id = $1`,
        [dto.tripId],
      );
      if (!trip) throw new NotFoundException('Trajet introuvable.');

      const booked = await tx.query(
        `SELECT 1 FROM bookings
         WHERE trip_id = $1 AND passenger_id = $2 AND status IN ('confirmed', 'used') LIMIT 1`,
        [dto.tripId, user.id],
      );
      if (!booked.length) throw new ForbiddenException('Seuls les passagers de ce trajet peuvent le noter.');
      if (!trip.arrived) throw new BadRequestException('Vous pourrez noter ce trajet une fois arrivé à destination.');

      const existing = await tx.query(`SELECT 1 FROM reviews WHERE trip_id = $1 AND passenger_id = $2`, [dto.tripId, user.id]);
      if (existing.length) throw new ConflictException('Vous avez déjà noté ce trajet.');

      const comment = dto.comment?.trim() || null;
      await tx.query(`INSERT INTO reviews (trip_id, passenger_id, rating, comment) VALUES ($1, $2, $3, $4)`, [
        dto.tripId,
        user.id,
        dto.rating,
        comment,
      ]);

      // the driver average is always recalculated from all his reviews
      const [rows] = await tx.query(
        `UPDATE driver_profiles dp
         SET rating_avg = COALESCE((
           SELECT ROUND(AVG(rv.rating), 1)
           FROM reviews rv
           JOIN trips t2 ON t2.id = rv.trip_id
           JOIN vehicles v2 ON v2.id = t2.vehicle_id
           WHERE v2.driver_id = dp.user_id), 0)
         WHERE dp.user_id = $1
         RETURNING dp.rating_avg::float AS "ratingAvg"`,
        [trip.driverId],
      );
      return { ok: true, ratingAvg: rows[0]?.ratingAvg ?? null };
    });
  }

  /** F27: the driver sees his average score, how many reviews, and the latest comments. */
  async driverSummary(user: AuthUser) {
    const [summary] = await this.db.query(
      `SELECT COALESCE(ROUND(AVG(rv.rating), 1), 0)::float AS average, COUNT(*)::int AS count
       FROM reviews rv
       JOIN trips t ON t.id = rv.trip_id
       JOIN vehicles v ON v.id = t.vehicle_id
       WHERE v.driver_id = $1`,
      [user.id],
    );
    const recent = await this.db.query(
      `SELECT rv.rating, rv.comment, to_char(rv.created_at, 'DD/MM/YYYY') AS "createdAt",
              u.first_name AS "passengerFirstName", os.city AS "from", ds.city AS "to"
       FROM reviews rv
       JOIN trips t ON t.id = rv.trip_id
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN routes r ON r.id = t.route_id
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       JOIN users u ON u.id = rv.passenger_id
       WHERE v.driver_id = $1
       ORDER BY rv.created_at DESC, rv.id DESC
       LIMIT 10`,
      [user.id],
    );
    return { average: summary.average, count: summary.count, recent };
  }

  /** F28: a passenger reports an incident (overcharging, unsafe driving, delay...). */
  async createReport(user: AuthUser, dto: CreateReportDto) {
    const [trip] = await this.db.query(
      `SELECT ${TRIP_STARTED} AS started
       FROM trips t JOIN routes r ON r.id = t.route_id
       WHERE t.id = $1`,
      [dto.tripId],
    );
    if (!trip) throw new NotFoundException('Trajet introuvable.');

    const booked = await this.db.query(
      `SELECT 1 FROM bookings
       WHERE trip_id = $1 AND passenger_id = $2 AND status IN ('confirmed', 'used') LIMIT 1`,
      [dto.tripId, user.id],
    );
    if (!booked.length) throw new ForbiddenException('Seuls les passagers de ce trajet peuvent le signaler.');
    if (!trip.started) throw new BadRequestException('Vous pourrez signaler un problème une fois le trajet commencé.');

    const existing = await this.db.query(`SELECT 1 FROM reports WHERE trip_id = $1 AND reporter_id = $2`, [dto.tripId, user.id]);
    if (existing.length) throw new ConflictException('Vous avez déjà signalé ce trajet.');

    await this.db.query(`INSERT INTO reports (reporter_id, trip_id, type, description) VALUES ($1, $2, $3, $4)`, [
      user.id,
      dto.tripId,
      dto.type,
      dto.description.trim(),
    ]);
    return { ok: true };
  }

  /** A bug or an account problem, reported from the profile page. It lands in the same list as the incidents. */
  async createSupportReport(user: AuthUser, dto: CreateSupportReportDto) {
    const open = await this.db.query(
      `SELECT COUNT(*)::int AS n FROM reports WHERE reporter_id = $1 AND trip_id IS NULL AND status <> 'resolved'`,
      [user.id],
    );
    if (open[0].n >= 5) {
      throw new ConflictException('Vous avez déjà 5 signalements en cours de traitement. Attendez une réponse avant d\'en envoyer d\'autres.');
    }
    await this.db.query(`INSERT INTO reports (reporter_id, trip_id, type, description) VALUES ($1, NULL, $2, $3)`, [
      user.id,
      dto.type,
      dto.description.trim(),
    ]);
    return { ok: true };
  }

  /** "Mes signalements": every report of the user with its status and the admin's answer. */
  myReports(user: AuthUser) {
    return this.db.query(
      `SELECT rp.id, rp.type, rp.description, rp.status, rp.resolution,
              to_char(rp.created_at, 'DD/MM/YYYY HH24:MI') AS "createdAt",
              to_char(rp.resolved_at, 'DD/MM/YYYY HH24:MI') AS "resolvedAt",
              rp.trip_id AS "tripId", os.city AS "from", ds.city AS "to",
              to_char(t.scheduled_departure, 'DD/MM/YYYY HH24:MI') AS departure, v.plate
       FROM reports rp
       LEFT JOIN trips t ON t.id = rp.trip_id
       LEFT JOIN routes r ON r.id = t.route_id
       LEFT JOIN stations os ON os.id = r.origin_station_id
       LEFT JOIN stations ds ON ds.id = r.destination_station_id
       LEFT JOIN vehicles v ON v.id = t.vehicle_id
       WHERE rp.reporter_id = $1
       ORDER BY rp.created_at DESC, rp.id DESC`,
      [user.id],
    );
  }
}
