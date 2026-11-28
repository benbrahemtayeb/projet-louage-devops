import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { normalizeEmail, normalizePhone } from '../auth/auth.service';
import { AssignStationDto, CreateStaffDto } from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(@InjectDataSource() private db: DataSource) {}

  listUsers(role?: string, q?: string) {
    return this.db.query(
      `SELECT u.id, u.first_name AS "firstName", u.last_name AS "lastName", u.email, u.phone,
              u.role, u.is_active AS "isActive", u.created_at AS "createdAt",
              dp.status AS "driverStatus", s.name AS "stationName"
       FROM users u
       LEFT JOIN driver_profiles dp ON dp.user_id = u.id
       LEFT JOIN station_managers sm ON sm.user_id = u.id
       LEFT JOIN stations s ON s.id = sm.station_id
       WHERE ($1::text IS NULL OR u.role = $1)
         AND ($2::text IS NULL OR (u.first_name || ' ' || u.last_name || ' ' || COALESCE(u.email, '') || ' ' || COALESCE(u.phone, '')) ILIKE '%' || $2 || '%')
       ORDER BY u.id`,
      [role || null, q || null],
    );
  }

  async setActive(id: number, isActive: boolean, adminId: number) {
    if (id === adminId) throw new BadRequestException('Vous ne pouvez pas suspendre votre propre compte.');
    // TypeORM returns [rows, affectedCount] for UPDATE ... RETURNING
    const [rows] = await this.db.query(`UPDATE users SET is_active = $1 WHERE id = $2 RETURNING id, is_active AS "isActive"`, [isActive, id]);
    if (!rows.length) throw new NotFoundException('Utilisateur introuvable.');
    return rows[0];
  }

  async createStaff(dto: CreateStaffDto) {
    const email = normalizeEmail(dto.email);
    const phone = normalizePhone(dto.phone);
    const dup = await this.db.query(
      `SELECT 1 FROM users WHERE lower(email) = $1 OR ($2::text IS NOT NULL AND phone = $2)`,
      [email, phone],
    );
    if (dup.length) throw new ConflictException('E-mail ou téléphone déjà utilisé.');
    if (dto.role === 'manager') {
      const st = await this.db.query('SELECT 1 FROM stations WHERE id = $1', [dto.stationId]);
      if (!st.length) throw new BadRequestException('Station introuvable.');
    }
    const hash = await bcrypt.hash(dto.password, 10);
    return this.db.transaction(async (tx) => {
      const [u] = await tx.query(
        `INSERT INTO users (first_name, last_name, email, phone, password_hash, role)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [dto.firstName.trim(), dto.lastName.trim(), email, phone, hash, dto.role],
      );
      if (dto.role === 'manager') {
        await tx.query('INSERT INTO station_managers (user_id, station_id) VALUES ($1, $2)', [u.id, dto.stationId]);
      }
      return { id: u.id };
    });
  }

  async assignStation(userId: number, dto: AssignStationDto) {
    const [u] = await this.db.query('SELECT role FROM users WHERE id = $1', [userId]);
    if (!u) throw new NotFoundException('Utilisateur introuvable.');
    if (u.role !== 'manager') throw new BadRequestException("Cet utilisateur n'est pas responsable de station.");
    await this.db.query(
      `INSERT INTO station_managers (user_id, station_id) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET station_id = EXCLUDED.station_id`,
      [userId, dto.stationId],
    );
    return { ok: true };
  }

  listDrivers(status?: string) {
    return this.db.query(
      `SELECT u.id, u.first_name AS "firstName", u.last_name AS "lastName", u.email, u.phone,
              u.is_active AS "isActive",
              dp.status, dp.license_number AS "licenseNumber", dp.rating_avg::float AS "ratingAvg",
              dp.approved_at AS "approvedAt",
              v.id AS "vehicleId", v.plate, v.model
       FROM driver_profiles dp
       JOIN users u ON u.id = dp.user_id
       LEFT JOIN vehicles v ON v.driver_id = u.id
       WHERE ($1::text IS NULL OR dp.status = $1)
       ORDER BY (dp.status = 'pending') DESC, u.id`,
      [status || null],
    );
  }

  async setDriverStatus(id: number, status: string) {
    const [rows] = await this.db.query(
      `UPDATE driver_profiles
       SET status = $1::text, approved_at = CASE WHEN $1::text = 'approved' THEN NOW() ELSE NULL END
       WHERE user_id = $2 RETURNING user_id AS id, status`,
      [status, id],
    );
    if (!rows.length) throw new NotFoundException('Chauffeur introuvable.');
    const d = rows[0];
    // an unapproved driver's vehicle cannot be used
    await this.db.query(`UPDATE vehicles SET status = $1 WHERE driver_id = $2`, [
      status === 'approved' ? 'active' : 'inactive',
      id,
    ]);
    return d;
  }

  // ---------------------------------------------------------------------------
  // F30: incident reports moderation
  // ---------------------------------------------------------------------------
  listReports(status?: string) {
    if (status && !['open', 'in_review', 'resolved'].includes(status)) {
      throw new BadRequestException('Statut de signalement invalide.');
    }
    return this.db.query(
      `SELECT rp.id, rp.type, rp.description, rp.status,
              to_char(rp.created_at, 'DD/MM/YYYY HH24:MI') AS "createdAt",
              ru.first_name || ' ' || ru.last_name AS reporter, ru.role AS "reporterRole",
              rp.resolution, to_char(rp.resolved_at, 'DD/MM/YYYY HH24:MI') AS "resolvedAt",
              rp.trip_id AS "tripId", os.city AS "from", ds.city AS "to",
              to_char(t.scheduled_departure, 'DD/MM/YYYY HH24:MI') AS departure,
              v.plate, du.id AS "driverId",
              du.first_name || ' ' || du.last_name AS driver,
              du.is_active AS "driverActive"
       FROM reports rp
       JOIN users ru ON ru.id = rp.reporter_id
       LEFT JOIN trips t ON t.id = rp.trip_id
       LEFT JOIN routes r ON r.id = t.route_id
       LEFT JOIN stations os ON os.id = r.origin_station_id
       LEFT JOIN stations ds ON ds.id = r.destination_station_id
       LEFT JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN users du ON du.id = v.driver_id
       WHERE ($1::text IS NULL OR rp.status = $1)
       ORDER BY CASE rp.status WHEN 'open' THEN 0 WHEN 'in_review' THEN 1 ELSE 2 END, rp.created_at DESC, rp.id DESC`,
      [status || null],
    );
  }

  /**
   * open -> in_review -> resolved. Resolving needs a written answer: the reporter reads it in "Mes signalements".
   * A resolved report is final (its answer cannot be erased).
   */
  async setReportStatus(id: number, status: string, resolution?: string) {
    const [current] = await this.db.query(`SELECT status FROM reports WHERE id = $1`, [id]);
    if (!current) throw new NotFoundException('Signalement introuvable.');
    if (current.status === 'resolved') throw new ConflictException('Ce signalement est déjà résolu.');

    const answer = resolution?.trim() ?? '';
    if (status === 'resolved' && answer.length < 5) {
      throw new BadRequestException('Écrivez la réponse envoyée au passager (5 caractères minimum).');
    }
    const resolving = status === 'resolved';
    const [rows] = await this.db.query(
      `UPDATE reports
       SET status = $1,
           resolution = CASE WHEN $3::boolean THEN $4::text ELSE resolution END,
           resolved_at = CASE WHEN $3::boolean THEN NOW() ELSE resolved_at END
       WHERE id = $2
       RETURNING id, status`,
      [status, id, resolving, answer],
    );
    return rows[0];
  }

  // ---------------------------------------------------------------------------
  // F31: analytics dashboard (all figures are computed by SQL on the real data)
  // ---------------------------------------------------------------------------
  async stats() {
    const BOOKED = `bk.status IN ('confirmed', 'used')`;
    const [
      [totals],
      tripsPerRoute,
      peakHours,
      demandByCity,
      [punctuality],
      [fill],
      ratingDistribution,
      reportsByType,
    ] = await Promise.all([
      this.db.query(
        `SELECT (SELECT COUNT(*) FROM users WHERE role = 'passenger')::int AS passengers,
                (SELECT COUNT(*) FROM driver_profiles WHERE status = 'approved')::int AS drivers,
                (SELECT COUNT(*) FROM trips WHERE status <> 'cancelled')::int AS trips,
                (SELECT COUNT(*) FROM trips WHERE status = 'arrived')::int AS "tripsCompleted",
                (SELECT COUNT(*) FROM bookings bk WHERE ${BOOKED})::int AS bookings,
                (SELECT COALESCE(SUM(total_price), 0) FROM bookings bk WHERE ${BOOKED} AND payment_status = 'paid')::float AS revenue,
                (SELECT COUNT(*) FROM reviews)::int AS reviews,
                (SELECT COALESCE(ROUND(AVG(rating), 1), 0) FROM reviews)::float AS "avgRating",
                (SELECT COUNT(*) FROM reports WHERE status <> 'resolved')::int AS "openReports"`,
      ),
      // trips per route (+ passengers carried)
      this.db.query(
        `SELECT os.city AS "from", ds.city AS "to", COUNT(*)::int AS trips,
                COALESCE(SUM(b.seats), 0)::int AS passengers
         FROM trips t
         JOIN routes r ON r.id = t.route_id
         JOIN stations os ON os.id = r.origin_station_id
         JOIN stations ds ON ds.id = r.destination_station_id
         LEFT JOIN LATERAL (
           SELECT SUM(bk.seats) AS seats FROM bookings bk WHERE bk.trip_id = t.id AND ${BOOKED}
         ) b ON TRUE
         WHERE t.status <> 'cancelled'
         GROUP BY os.city, ds.city
         ORDER BY trips DESC, passengers DESC
         LIMIT 8`,
      ),
      // peak hours: passengers by scheduled departure hour
      this.db.query(
        `SELECT EXTRACT(HOUR FROM t.scheduled_departure)::int AS hour, SUM(bk.seats)::int AS passengers
         FROM bookings bk JOIN trips t ON t.id = bk.trip_id
         WHERE ${BOOKED}
         GROUP BY 1 ORDER BY 1`,
      ),
      // demand by departure city (ranked version of the demand heatmap)
      this.db.query(
        `SELECT os.city, SUM(bk.seats)::int AS passengers
         FROM bookings bk
         JOIN trips t ON t.id = bk.trip_id
         JOIN routes r ON r.id = t.route_id
         JOIN stations os ON os.id = r.origin_station_id
         WHERE ${BOOKED}
         GROUP BY os.city ORDER BY passengers DESC LIMIT 8`,
      ),
      // punctuality: left at most 5 minutes after the scheduled time
      this.db.query(
        `SELECT COUNT(*) FILTER (WHERE departed_at IS NOT NULL)::int AS departed,
                COUNT(*) FILTER (WHERE departed_at IS NOT NULL
                                   AND departed_at <= scheduled_departure + INTERVAL '5 minutes')::int AS "onTime"
         FROM trips WHERE status <> 'cancelled'`,
      ),
      // average fill rate of the trips that left
      this.db.query(
        `SELECT COALESCE(ROUND(100.0 * SUM(COALESCE(b.seats, 0)) / NULLIF(SUM(t.seats_total), 0)), 0)::int AS "fillRate"
         FROM trips t
         LEFT JOIN LATERAL (
           SELECT SUM(bk.seats) AS seats FROM bookings bk WHERE bk.trip_id = t.id AND ${BOOKED}
         ) b ON TRUE
         WHERE t.status IN ('departed', 'arrived')`,
      ),
      this.db.query(`SELECT rating, COUNT(*)::int AS count FROM reviews GROUP BY rating ORDER BY rating`),
      this.db.query(`SELECT type, COUNT(*)::int AS count FROM reports GROUP BY type ORDER BY count DESC`),
    ]);

    return {
      totals,
      tripsPerRoute,
      peakHours,
      demandByCity,
      punctuality: {
        departed: punctuality.departed,
        onTime: punctuality.onTime,
        percent: punctuality.departed ? Math.round((100 * punctuality.onTime) / punctuality.departed) : null,
      },
      fillRate: fill.fillRate,
      ratingDistribution,
      reportsByType,
    };
  }
}
