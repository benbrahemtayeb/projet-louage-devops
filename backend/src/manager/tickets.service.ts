import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../common/auth-user';

@Injectable()
export class TicketsService {
  constructor(@InjectDataSource() private db: DataSource) {}

  /**
   * Validates the QR ticket of a passenger at boarding (station manager or driver of the louage).
   * The booking becomes "used" so the same ticket cannot be used twice.
   */
  async validate(user: AuthUser, token: string) {
    return this.db.transaction(async (tx) => {
      const [b] = await tx.query(
        `SELECT b.id, b.status, b.seats, b.source, b.payment_method AS "paymentMethod",
                b.payment_status AS "paymentStatus", b.total_price::float AS "totalPrice",
                COALESCE(u.first_name || ' ' || u.last_name, 'Client guichet') AS passenger,
                t.status AS "tripStatus", r.origin_station_id AS "originId", v.driver_id AS "driverId",
                os.city AS "from", ds.city AS "to", v.plate,
                to_char(t.scheduled_departure, 'DD/MM/YYYY HH24:MI') AS departure
         FROM bookings b
         JOIN trips t ON t.id = b.trip_id
         JOIN routes r ON r.id = t.route_id
         JOIN stations os ON os.id = r.origin_station_id
         JOIN stations ds ON ds.id = r.destination_station_id
         JOIN vehicles v ON v.id = t.vehicle_id
         LEFT JOIN users u ON u.id = b.passenger_id
         WHERE b.qr_token = $1 FOR UPDATE OF b`,
        [token.trim()],
      );
      if (!b) throw new NotFoundException('Billet inconnu : ce code ne correspond à aucune réservation.');

      // the ticket must be for a louage of this manager's station, or of this driver
      if (user.role === 'manager') {
        const [mine] = await tx.query(`SELECT station_id AS "stationId" FROM station_managers WHERE user_id = $1`, [user.id]);
        if (!mine || mine.stationId !== b.originId) {
          throw new ForbiddenException(`Ce billet est pour un départ de ${b.from}, pas de votre station.`);
        }
      } else if (b.driverId !== user.id) {
        throw new ForbiddenException('Ce billet n’est pas pour votre louage.');
      }

      const route = `${b.from} → ${b.to}, ${b.departure}`;
      if (b.status === 'used') throw new BadRequestException(`Billet déjà utilisé (${b.passenger}, ${route}).`);
      if (b.status === 'cancelled') throw new BadRequestException('Ce billet a été annulé.');
      if (b.status === 'locked') throw new BadRequestException('Paiement non finalisé : ce billet n’est pas valide.');
      if (b.status !== 'confirmed') throw new BadRequestException('Ce billet n’est pas valide.');
      if (!['waiting', 'boarding'].includes(b.tripStatus)) {
        throw new BadRequestException('Ce louage est déjà parti ou le départ est annulé.');
      }

      // pay on board: the passenger pays the driver now
      const toCollect = b.paymentMethod === 'on_board' && b.paymentStatus !== 'paid' ? b.totalPrice : 0;
      await tx.query(
        `UPDATE bookings SET status = 'used',
                payment_status = CASE WHEN payment_method = 'on_board' THEN 'paid' ELSE payment_status END
         WHERE id = $1`,
        [b.id],
      );
      return {
        ok: true,
        passenger: b.passenger,
        seats: b.seats,
        route,
        plate: b.plate,
        toCollect,
        paidOnline: b.paymentMethod === 'card',
      };
    });
  }
}