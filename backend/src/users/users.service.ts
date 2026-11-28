import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { AuthService, normalizeEmail, normalizePhone } from '../auth/auth.service';
import { ChangePasswordDto, UpdateProfileDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectDataSource() private db: DataSource,
    private auth: AuthService,
  ) {}

  me(userId: number) {
    return this.auth.profile(userId);
  }

  async update(userId: number, dto: UpdateProfileDto) {
    const [cur] = await this.db.query('SELECT * FROM users WHERE id = $1', [userId]);

    const email = dto.email === undefined ? cur.email : normalizeEmail(dto.email);
    const phone = dto.phone === undefined ? cur.phone : normalizePhone(dto.phone);
    if (!email && !phone) {
      throw new BadRequestException('Gardez au moins une adresse e-mail ou un numéro de téléphone.');
    }

    const clash = await this.db.query(
      `SELECT email FROM users WHERE id <> $3 AND (($1::text IS NOT NULL AND lower(email) = $1) OR ($2::text IS NOT NULL AND phone = $2))`,
      [email, phone, userId],
    );
    if (clash.length) {
      throw new ConflictException(
        clash[0].email && clash[0].email === email
          ? 'Cette adresse e-mail est déjà utilisée.'
          : 'Ce numéro de téléphone est déjà utilisé.',
      );
    }

    await this.db.query(
      `UPDATE users SET first_name = $1, last_name = $2, email = $3, phone = $4 WHERE id = $5`,
      [dto.firstName?.trim() ?? cur.first_name, dto.lastName?.trim() ?? cur.last_name, email, phone, userId],
    );
    return this.auth.profile(userId);
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const [u] = await this.db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!(await bcrypt.compare(dto.currentPassword, u.password_hash))) {
      throw new UnauthorizedException('Mot de passe actuel incorrect.');
    }
    await this.db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      await bcrypt.hash(dto.newPassword, 10),
      userId,
    ]);
    return { message: 'Mot de passe modifié.' };
  }

  /**
   * Account deletion (privacy requirement). Trips, bookings and reviews are
   * statistics the platform must keep, so the person is anonymised instead of
   * the rows being removed: name, e-mail, phone and password are wiped.
   */
  async deleteAccount(userId: number, password: string, role: string) {
    const [u] = await this.db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!(await bcrypt.compare(password, u.password_hash))) {
      throw new UnauthorizedException('Mot de passe incorrect.');
    }
    if (role === 'admin') {
      throw new BadRequestException('Un compte administrateur ne peut pas être supprimé ici.');
    }

    if (role === 'driver') {
      const open = await this.db.query(
        `SELECT 1 FROM trips t JOIN vehicles v ON v.id = t.vehicle_id
         WHERE v.driver_id = $1 AND t.status IN ('waiting', 'boarding', 'departed') LIMIT 1`,
        [userId],
      );
      if (open.length) {
        throw new ConflictException('Vous avez encore des trajets en cours ou à venir. Terminez-les ou annulez-les avant de supprimer votre compte.');
      }
    }

    await this.db.transaction(async (tx) => {
      // free the seats the person had reserved on upcoming trips
      await tx.query(
        `UPDATE bookings SET status = 'cancelled'
         WHERE passenger_id = $1 AND status IN ('locked', 'confirmed')
           AND trip_id IN (SELECT id FROM trips WHERE status IN ('waiting', 'boarding'))`,
        [userId],
      );
      await tx.query('DELETE FROM waitlist_entries WHERE user_id = $1', [userId]);
      await tx.query('DELETE FROM notifications WHERE user_id = $1', [userId]);
      await tx.query('DELETE FROM password_resets WHERE user_id = $1', [userId]);
      await tx.query('DELETE FROM station_managers WHERE user_id = $1', [userId]);
      await tx.query(`UPDATE vehicles SET status = 'inactive' WHERE driver_id = $1`, [userId]);
      await tx.query(
        `UPDATE users SET first_name = 'Compte', last_name = 'supprimé', email = $2, phone = NULL,
                password_hash = $3, is_active = FALSE
         WHERE id = $1`,
        [userId, `deleted-${userId}@deleted.invalid`, await bcrypt.hash(randomBytes(16).toString('hex'), 10)],
      );
    });
    return { message: 'Compte supprimé.' };
  }
}
