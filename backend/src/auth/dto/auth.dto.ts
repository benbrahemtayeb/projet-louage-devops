import { IsEmail, IsIn, IsOptional, IsString, Length, MinLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';

const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

export class RegisterDto {
  @IsString() @Length(1, 60) firstName: string;
  @IsString() @Length(1, 60) lastName: string;

  @Transform(emptyToNull)
  @ValidateIf((o) => o.email !== null && o.email !== undefined)
  @IsEmail({}, { message: "L'adresse e-mail n'est pas valide." })
  email?: string | null;

  @Transform(emptyToNull)
  @ValidateIf((o) => o.phone !== null && o.phone !== undefined)
  @IsString() @Length(8, 20)
  phone?: string | null;

  @IsString() @MinLength(8, { message: 'Le mot de passe doit contenir au moins 8 caractères.' })
  password: string;

  @IsIn(['passenger', 'driver'])
  role: 'passenger' | 'driver';

  // Driver only (checked in the service)
  @IsOptional() @IsString() @Length(3, 30) licenseNumber?: string;
  @IsOptional() @IsString() @Length(3, 20) plate?: string;
  @IsOptional() @IsString() @Length(1, 60) model?: string;
}

export class LoginDto {
  @IsString() @Length(3, 120) identifier: string;
  @IsString() @Length(1, 100) password: string;
}

export class ForgotPasswordDto {
  @IsString() @Length(3, 120) identifier: string;
}

export class ResetPasswordDto {
  @IsString() @Length(20, 200) token: string;
  @IsString() @MinLength(8, { message: 'Le mot de passe doit contenir au moins 8 caractères.' })
  password: string;
}
