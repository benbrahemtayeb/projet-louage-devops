import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { progressOf, simplify } from './geo';
import { RouteGeometryService } from './route-geometry.service';
import { simSpeed } from './simulator.service';

@Injectable()
export class TrackingService {
  constructor(
    @InjectDataSource() private db: DataSource,
    private config: ConfigService,
    private geometry: RouteGeometryService,
  ) {}

  /** Everything the live tracking page needs: position, road, progress, ETA and delay. */
  async getTracking(tripId: number) {
    const [t] = await this.db.query(
      `SELECT t.id, v.plate, u.first_name || ' ' || u.last_name AS driver, dp.rating_avg::float AS rating,
              r.distance_km::float AS "distanceKm", r.base_duration_min AS "durationMin", r.fare::float AS fare,
              os.id AS "fromId", os.name AS "fromName", os.city AS "fromCity", os.latitude AS "fromLat", os.longitude AS "fromLng",
              ds.id AS "toId", ds.name AS "toName", ds.city AS "toCity", ds.latitude AS "toLat", ds.longitude AS "toLng",
              to_char(t.scheduled_departure, 'DD/MM/YYYY') AS date,
              to_char(t.scheduled_departure, 'HH24:MI') AS time,
              to_char(t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute', 'HH24:MI') AS eta,
              EXTRACT(EPOCH FROM (t.scheduled_departure - NOW())) / 60 AS "minutesToDeparture",
              EXTRACT(EPOCH FROM (t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute' - NOW())) / 60
                AS "scheduledRemainingMin",
              t.seats_total AS "seatsTotal",
              t.seats_total - COALESCE(b.booked, 0)::int AS "seatsLeft",
              CASE
                WHEN t.status IN ('cancelled', 'arrived') THEN t.status
                WHEN NOW() >= t.scheduled_departure + r.base_duration_min * INTERVAL '1 minute' THEN 'arrived'
                WHEN NOW() >= t.scheduled_departure THEN 'departed'
                ELSE t.status
              END AS status
       FROM trips t
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN users u ON u.id = v.driver_id
       JOIN driver_profiles dp ON dp.user_id = u.id
       JOIN routes r ON r.id = t.route_id
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       LEFT JOIN LATERAL (
         SELECT SUM(bk.seats) AS booked FROM bookings bk
         WHERE bk.trip_id = t.id
           AND (bk.status IN ('confirmed', 'used') OR (bk.status = 'locked' AND bk.lock_expires_at > NOW()))
       ) b ON TRUE
       WHERE t.id = $1`,
      [tripId],
    );
    if (!t) throw new NotFoundException('Louage introuvable.');

    const path = await this.geometry.pathBetween(
      { id: t.fromId, latitude: t.fromLat, longitude: t.fromLng },
      { id: t.toId, latitude: t.toLat, longitude: t.toLng },
    );

    // privacy: the position of a louage is only shown while it is on the road
    let position: { latitude: number; longitude: number; speedKmh: number | null; heading: number | null; secondsAgo: number } | null = null;
    if (t.status === 'departed') {
      const [p] = await this.db.query(
        `SELECT latitude, longitude, speed_kmh::float AS "speedKmh", heading,
                EXTRACT(EPOCH FROM (NOW() - recorded_at))::int AS "secondsAgo"
         FROM trip_positions WHERE trip_id = $1 ORDER BY recorded_at DESC, id DESC LIMIT 1`,
        [tripId],
      );
      position = p ?? null;
    }

    const speed = simSpeed(this.config);
    let progress = 0;
    if (t.status === 'arrived') progress = 1;
    else if (position) progress = progressOf(path, [position.latitude, position.longitude]);

    const remainingMin = t.status === 'departed' || t.status === 'arrived' ? ((1 - progress) * t.durationMin) / speed : null;
    let etaLive: string | null = null;
    let delayMin = 0;
    if (t.status === 'departed' && remainingMin !== null) {
      const [{ eta }] = await this.db.query(`SELECT to_char(NOW() + $1::float * INTERVAL '1 minute', 'HH24:MI') AS eta`, [
        remainingMin,
      ]);
      etaLive = eta;
      delayMin = Math.max(0, Math.round(remainingMin - Number(t.scheduledRemainingMin)));
    }

    return {
      id: t.id,
      status: t.status,
      plate: t.plate,
      driver: t.driver,
      rating: t.rating,
      from: { name: t.fromName, city: t.fromCity, latitude: t.fromLat, longitude: t.fromLng },
      to: { name: t.toName, city: t.toCity, latitude: t.toLat, longitude: t.toLng },
      date: t.date,
      time: t.time,
      scheduledEta: t.eta,
      etaLive,
      delayMin,
      minutesToDeparture: Math.round(Number(t.minutesToDeparture)),
      seatsTotal: t.seatsTotal,
      seatsLeft: t.seatsLeft,
      distanceKm: t.distanceKm,
      progress,
      remainingKm: Math.round((1 - progress) * t.distanceKm * 10) / 10,
      remainingMin: remainingMin === null ? null : Math.round(remainingMin),
      position,
      path: simplify(path.points, 300),
    };
  }
}