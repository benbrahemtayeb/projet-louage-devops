import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../common/auth-user';
import { CreateOwnVehicleDto, CreateVehicleDto, UpdateVehicleDto } from './vehicles.dto';

const SELECT = `
  SELECT v.id, v.plate, v.model, v.capacity, v.status, v.driver_id AS "driverId",
         u.first_name || ' ' || u.last_name AS "driverName"
  FROM vehicles v JOIN users u ON u.id = v.driver_id`;

@Injectable()
export class VehiclesService {
  constructor(@InjectDataSource() private db: DataSource) {}

  /** Admin sees every vehicle, a driver only his own. */
  findAll(user: AuthUser) {
    return user.role === 'admin'
      ? this.db.query(`${SELECT} ORDER BY v.id`)
      : this.db.query(`${SELECT} WHERE v.driver_id = $1 ORDER BY v.id`, [user.id]);
  }

  async findOne(id: number) {
    const [v] = await this.db.query(`${SELECT} WHERE v.id = $1`, [id]);
    if (!v) throw new NotFoundException('Véhicule introuvable.');
    return v;
  }

  async create(dto: CreateVehicleDto) {
    const [d] = await this.db.query(`SELECT role FROM users WHERE id = $1`, [dto.driverId]);
    if (!d || d.role !== 'driver') throw new BadRequestException("Le propriétaire doit être un chauffeur.");
    const [existing] = await this.db.query(`SELECT id FROM vehicles WHERE driver_id = $1`, [dto.driverId]);
    if (existing) throw new BadRequestException('Un chauffeur ne peut avoir qu’un seul louage.');
    const [v] = await this.db.query(
      `INSERT INTO vehicles (plate, driver_id, model, capacity, status) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [dto.plate.trim().toUpperCase(), dto.driverId, dto.model ?? null, dto.capacity ?? 8, dto.status ?? 'active'],
    );
    return this.findOne(v.id);
  }

  async createForDriver(user: AuthUser, dto: CreateOwnVehicleDto) {
    const [existing] = await this.db.query(`SELECT id FROM vehicles WHERE driver_id = $1`, [user.id]);
    if (existing) throw new BadRequestException('Vous avez déjà un louage associé.');
    const [v] = await this.db.query(
      `INSERT INTO vehicles (plate, driver_id, model, capacity, status)
       VALUES ($1, $2, $3, $4, 'active') RETURNING id`,
      [dto.plate.trim().toUpperCase(), user.id, dto.model ?? null, dto.capacity ?? 8],
    );
    return this.findOne(v.id);
  }

  async update(id: number, dto: UpdateVehicleDto) {
    const cur = await this.findOne(id);
    if (dto.driverId && dto.driverId !== cur.driverId) {
      const [existing] = await this.db.query(`SELECT id FROM vehicles WHERE driver_id = $1 AND id <> $2`, [
        dto.driverId,
        id,
      ]);
      if (existing) throw new BadRequestException('Un chauffeur ne peut avoir qu’un seul louage.');
    }
    await this.db.query(
      `UPDATE vehicles SET plate = $1, driver_id = $2, model = $3, capacity = $4, status = $5 WHERE id = $6`,
      [
        dto.plate ? dto.plate.trim().toUpperCase() : cur.plate,
        dto.driverId ?? cur.driverId,
        dto.model ?? cur.model,
        dto.capacity ?? cur.capacity,
        dto.status ?? cur.status,
        id,
      ],
    );
    return this.findOne(id);
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.db.query('DELETE FROM vehicles WHERE id = $1', [id]); // 409 if trips use it
    return { ok: true };
  }
}
