import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CreateRouteDto, UpdateRouteDto } from './dto/route.dto';

const SELECT = `
  SELECT r.id,
         r.origin_station_id AS "originStationId", os.name AS "originName", os.city AS "originCity",
         r.destination_station_id AS "destinationStationId", ds.name AS "destinationName", ds.city AS "destinationCity",
         r.distance_km::float AS "distanceKm", r.base_duration_min AS "baseDurationMin", r.fare::float AS fare
  FROM routes r
  JOIN stations os ON os.id = r.origin_station_id
  JOIN stations ds ON ds.id = r.destination_station_id`;

@Injectable()
export class RoutesService {
  constructor(@InjectDataSource() private db: DataSource) {}

  findAll() {
    return this.db.query(`${SELECT} ORDER BY os.city, ds.city`);
  }

  async findOne(id: number) {
    const [r] = await this.db.query(`${SELECT} WHERE r.id = $1`, [id]);
    if (!r) throw new NotFoundException('Trajet introuvable.');
    return r;
  }

  async create(dto: CreateRouteDto) {
    if (dto.originStationId === dto.destinationStationId) {
      throw new BadRequestException('Le départ et la destination doivent être différents.');
    }
    const [r] = await this.db.query(
      `INSERT INTO routes (origin_station_id, destination_station_id, distance_km, base_duration_min, fare)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [dto.originStationId, dto.destinationStationId, dto.distanceKm, dto.baseDurationMin, dto.fare],
    );
    // a route works in both directions: Tunis -> Nabeul also creates Nabeul -> Tunis
    await this.db.query(
      `INSERT INTO routes (origin_station_id, destination_station_id, distance_km, base_duration_min, fare)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (origin_station_id, destination_station_id) DO NOTHING`,
      [dto.destinationStationId, dto.originStationId, dto.distanceKm, dto.baseDurationMin, dto.fare],
    );
    return this.findOne(r.id);
  }

  async update(id: number, dto: UpdateRouteDto) {
    const cur = await this.findOne(id);
    const origin = dto.originStationId ?? cur.originStationId;
    const dest = dto.destinationStationId ?? cur.destinationStationId;
    if (origin === dest) throw new BadRequestException('Le départ et la destination doivent être différents.');
    await this.db.query(
      `UPDATE routes SET origin_station_id = $1, destination_station_id = $2, distance_km = $3,
              base_duration_min = $4, fare = $5 WHERE id = $6`,
      [origin, dest, dto.distanceKm ?? cur.distanceKm, dto.baseDurationMin ?? cur.baseDurationMin, dto.fare ?? cur.fare, id],
    );
    // keep the opposite direction identical
    await this.db.query(
      `UPDATE routes SET distance_km = $3, base_duration_min = $4, fare = $5
       WHERE origin_station_id = $2 AND destination_station_id = $1`,
      [origin, dest, dto.distanceKm ?? cur.distanceKm, dto.baseDurationMin ?? cur.baseDurationMin, dto.fare ?? cur.fare],
    );
    return this.findOne(id);
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.db.query('DELETE FROM routes WHERE id = $1', [id]); // 409 if trips use it
    return { ok: true };
  }
}