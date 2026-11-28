import { IsEmail, IsOptional, IsString, Length, MinLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';

const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

export class UpdateProfileDto {
  @IsOptional() @IsString() @Length(1, 60) firstName?: string;
  @IsOptional() @IsString() @Length(1, 60) lastName?: string;

  @Transform(emptyToNull)
  @IsOptional()
  @ValidateIf((o) => o.email !== null)
  @IsEmail({}, { message: "L'adresse e-mail n'est pas valide." })
  email?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @ValidateIf((o) => o.phone !== null)
  @IsString() @Length(8, 20)
  phone?: string | null;
}

export class ChangePasswordDto {
  @IsString() currentPassword: string;
  @IsString() @MinLength(8, { message: 'Le mot de passe doit contenir au moins 8 caractères.' })
  newPassword: string;
}

export class DeleteAccountDto {
  @IsString() password: string;
}
