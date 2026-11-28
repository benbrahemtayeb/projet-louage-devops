import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { pointAt } from './geo';
import { RouteGeometryService } from './route-geometry.service';
import { TripsService } from './trips.service';

/** Simulation speed: 1 = real time. SIM_SPEED=30 makes a 2 hour trip last 4 minutes (demo). */
export function simSpeed(config: ConfigService): number {
  if (config.get<string>('SIM_ENABLED') === 'false') return 1;
  const speed = Number(config.get<string>('SIM_SPEED') ?? 1);
  return speed > 0 ? speed : 1;
}

/**
 * GPS simulator. There are no real drivers, so this service plays their phones:
 *  - a louage whose departure time has passed leaves the station (status "departed");
 *  - every few seconds each louage on the road gets a new GPS point, further along the road
 *    from the departure station towards the destination station;
 *  - when it reaches the destination, the trip is marked "arrived".
 * Positions are written in trip_positions, exactly where a real driver app would write them.
 */
@Injectable()
export class SimulatorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SimulatorService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    @InjectDataSource() private db: DataSource,
    private config: ConfigService,
    private geometry: RouteGeometryService,
    private trips: TripsService,
  ) {}

  onModuleInit() {
    if (this.config.get<string>('SIM_ENABLED') === 'false') {
      this.logger.log('GPS simulator disabled (SIM_ENABLED=false).');
      return;
    }
    const seconds = Math.max(1, Number(this.config.get<string>('SIM_INTERVAL_SEC') ?? 5));
    this.logger.log(`GPS simulator started: one update every ${seconds}s, speed x${simSpeed(this.config)}.`);
    this.timer = setInterval(() => void this.tick(), seconds * 1000);
    void this.tick();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return; // the previous update is not finished yet
    this.running = true;
    try {
      await this.departOverdueTrips();
      await this.moveLouages();
    } catch (err) {
      this.logger.error(`Simulation step failed: ${(err as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  /** The departure time has passed: the louage leaves (the app already shows it "en route"). */
  private async departOverdueTrips() {
    await this.db.transaction(async (tx) => {
      const overdue = await tx.query(
        `SELECT id FROM trips WHERE status IN ('waiting', 'boarding') AND scheduled_departure <= NOW() FOR UPDATE`,
      );
      for (const t of overdue) {
        await tx.query(`UPDATE trips SET status = 'departed', departed_at = scheduled_departure WHERE id = $1`, [t.id]);
        await this.trips.applyStatusEffects(tx, t.id, 'departed');
      }
    });
  }

  private async moveLouages() {
    const speed = simSpeed(this.config);
    const moving = await this.db.query(
      `SELECT t.id,
              EXTRACT(EPOCH FROM (NOW() - t.departed_at)) / 60 AS "elapsedMin",
              r.base_duration_min AS "durationMin", r.distance_km::float AS "distanceKm",
              os.id AS "fromId", os.latitude AS "fromLat", os.longitude AS "fromLng",
              ds.id AS "toId", ds.latitude AS "toLat", ds.longitude AS "toLng"
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       WHERE t.status = 'departed' AND t.departed_at IS NOT NULL`,
    );

    for (const trip of moving) {
      const progress = (Number(trip.elapsedMin) * speed) / trip.durationMin;
      const path = await this.geometry.pathBetween(
        { id: trip.fromId, latitude: trip.fromLat, longitude: trip.fromLng },
        { id: trip.toId, latitude: trip.toLat, longitude: trip.toLng },
      );

      if (progress >= 1) {
        await this.arrive(trip.id, trip.durationMin, speed, [trip.toLat, trip.toLng]);
        continue;
      }
      const { position, heading } = pointAt(path, progress);
      // average speed of the route (always the real one, even in fast demo mode), with a small variation
      const average = trip.distanceKm / (trip.durationMin / 60);
      const speedKmh = Math.round(average * (1 + 0.06 * Math.sin(Date.now() / 9000)) * 10) / 10;
      await this.db.query(
        `INSERT INTO trip_positions (trip_id, latitude, longitude, speed_kmh, heading) VALUES ($1, $2, $3, $4, $5)`,
        [trip.id, position[0], position[1], Math.min(speedKmh, 999.9), heading],
      );
      // keep the table small: only the latest points of each trip
      await this.db.query(
        `DELETE FROM trip_positions WHERE trip_id = $1 AND id NOT IN (
           SELECT id FROM trip_positions WHERE trip_id = $1 ORDER BY recorded_at DESC, id DESC LIMIT 400)`,
        [trip.id],
      );
    }
  }

  private async arrive(tripId: number, durationMin: number, speed: number, destination: [number, number]) {
    await this.db.transaction(async (tx) => {
      const [locked] = await tx.query(`SELECT status FROM trips WHERE id = $1 FOR UPDATE`, [tripId]);
      if (locked?.status !== 'departed') return;
      await tx.query(
        `UPDATE trips SET status = 'arrived',
                arrived_at = LEAST(NOW(), departed_at + ($2::float * INTERVAL '1 minute'))
         WHERE id = $1`,
        [tripId, durationMin / speed],
      );
      await this.trips.applyStatusEffects(tx, tripId, 'arrived');
      await tx.query(
        `INSERT INTO trip_positions (trip_id, latitude, longitude, speed_kmh, heading) VALUES ($1, $2, $3, 0, NULL)`,
        [tripId, destination[0], destination[1]],
      );
    });
  }
}