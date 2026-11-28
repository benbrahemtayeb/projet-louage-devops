import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './dto/auth.dto';

export function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  let p = raw.replace(/[^\d+]/g, '');
  if (/^\d{8}$/.test(p)) p = '+216' + p;
  else if (/^216\d{8}$/.test(p)) p = '+' + p;
  return p;
}

export function normalizeEmail(raw?: string | null): string | null {
  return raw ? raw.trim().toLowerCase() : null;
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    @InjectDataSource() private db: DataSource,
    private jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = normalizeEmail(dto.email);
    const phone = normalizePhone(dto.phone);
    if (!email && !phone) {
      throw new BadRequestException('Renseignez au moins une adresse e-mail ou un numéro de téléphone.');
    }
    if (dto.role === 'driver' && (!dto.licenseNumber || !dto.plate)) {
      throw new BadRequestException(
        "Un chauffeur doit renseigner son numéro de permis et l'immatriculation de son véhicule.",
      );
    }

    const exists = await this.db.query(
      `SELECT email, phone FROM users WHERE ($1::text IS NOT NULL AND lower(email) = $1) OR ($2::text IS NOT NULL AND phone = $2)`,
      [email, phone],
    );
    if (exists.length) {
      throw new ConflictException(
        exists[0].email === email && email
          ? 'Cette adresse e-mail est déjà utilisée.'
          : 'Ce numéro de téléphone est déjà utilisé.',
      );
    }

    const hash = await bcrypt.hash(dto.password, 10);

    return this.db.transaction(async (tx) => {
      const [user] = await tx.query(
        `INSERT INTO users (first_name, last_name, email, phone, password_hash, role)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [dto.firstName.trim(), dto.lastName.trim(), email, phone, hash, dto.role],
      );

      if (dto.role === 'driver') {
        const lic = await tx.query('SELECT 1 FROM driver_profiles WHERE license_number = $1', [dto.licenseNumber]);
        if (lic.length) throw new ConflictException('Ce numéro de permis est déjà enregistré.');
        const plate = await tx.query('SELECT 1 FROM vehicles WHERE plate = $1', [dto.plate!.trim().toUpperCase()]);
        if (plate.length) throw new ConflictException("Cette immatriculation est déjà enregistrée.");

        await tx.query(`INSERT INTO driver_profiles (user_id, license_number) VALUES ($1, $2)`, [
          user.id,
          dto.licenseNumber!.trim(),
        ]);
        await tx.query(`INSERT INTO vehicles (plate, driver_id, model, status) VALUES ($1, $2, $3, 'inactive')`, [
          dto.plate!.trim().toUpperCase(),
          user.id,
          dto.model?.trim() || null,
        ]);
      }
      return {
        id: user.id,
        message:
          dto.role === 'driver'
            ? "Compte créé. Il sera activé après validation par un administrateur."
            : 'Compte créé.',
      };
    });
  }

  async login(dto: LoginDto) {
    const id = dto.identifier.trim();
    const rows = await this.db.query(
      id.includes('@')
        ? `SELECT * FROM users WHERE lower(email) = $1`
        : `SELECT * FROM users WHERE phone = $1`,
      [id.includes('@') ? id.toLowerCase() : normalizePhone(id)],
    );
    const u = rows[0];
    // same message for unknown user and wrong password (no account enumeration)
    if (!u || !(await bcrypt.compare(dto.password, u.password_hash))) {
      throw new UnauthorizedException('Identifiants incorrects.');
    }
    if (!u.is_active) throw new ForbiddenException('Ce compte est suspendu.');

    const accessToken = await this.jwt.signAsync({ sub: u.id, role: u.role });
    return { accessToken, user: await this.profile(u.id) };
  }

  /** Public profile of a user (also used by GET /users/me). */
  async profile(userId: number) {
    const [u] = await this.db.query(
      `SELECT u.id, u.first_name AS "firstName", u.last_name AS "lastName", u.email, u.phone,
              u.role, u.created_at AS "createdAt",
              dp.status AS "driverStatus", dp.license_number AS "licenseNumber",
              dp.rating_avg::float AS "ratingAvg",
              sm.station_id AS "stationId", s.name AS "stationName"
       FROM users u
       LEFT JOIN driver_profiles dp ON dp.user_id = u.id
       LEFT JOIN station_managers sm ON sm.user_id = u.id
       LEFT JOIN stations s ON s.id = sm.station_id
       WHERE u.id = $1`,
      [userId],
    );
    return u;
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const id = dto.identifier.trim();
    const rows = await this.db.query(
      id.includes('@')
        ? `SELECT id FROM users WHERE lower(email) = $1 AND is_active`
        : `SELECT id FROM users WHERE phone = $1 AND is_active`,
      [id.includes('@') ? id.toLowerCase() : normalizePhone(id)],
    );

    // Always the same answer, so nobody can test which accounts exist.
    const response: { message: string; devResetLink?: string } = {
      message: 'Si ce compte existe, un lien de réinitialisation a été envoyé.',
    };
    if (!rows.length) return response;

    const token = randomBytes(32).toString('hex');
    await this.db.query(`UPDATE password_resets SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`, [rows[0].id]);
    await this.db.query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [rows[0].id, sha256(token)],
    );

    // No mail/SMS provider in this project: the link is printed in the server console.
    const link = `http://localhost:5173/reset-password?token=${token}`;
    console.log(`[PASSWORD RESET] ${link}`);
    if (process.env.NODE_ENV !== 'production') response.devResetLink = link; // demo only
    return response;
  }

  async resetPassword(dto: ResetPasswordDto) {
    const [row] = await this.db.query(
      `SELECT id, user_id FROM password_resets
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()`,
      [sha256(dto.token)],
    );
    if (!row) throw new BadRequestException('Lien invalide ou expiré.');

    const hash = await bcrypt.hash(dto.password, 10);
    await this.db.transaction(async (tx) => {
      await tx.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, row.user_id]);
      await tx.query('UPDATE password_resets SET used_at = NOW() WHERE id = $1', [row.id]);
    });
    return { message: 'Mot de passe modifié. Vous pouvez vous connecter.' };
  }
}
