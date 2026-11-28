import { IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';

export const REPORT_TYPES = ['overcharging', 'unsafe_driving', 'delay', 'other'] as const;

export class CreateReviewDto {
  @IsInt()
  tripId!: number;

  @IsInt({ message: 'La note doit être un nombre entier entre 1 et 5.' })
  @Min(1, { message: 'La note doit être comprise entre 1 et 5.' })
  @Max(5, { message: 'La note doit être comprise entre 1 et 5.' })
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Le commentaire ne peut pas dépasser 500 caractères.' })
  comment?: string;
}

/** A bug / account problem reported from the profile page (no trip attached). */
export class CreateSupportReportDto {
  @IsIn(['bug', 'account', 'other'], { message: 'Type de signalement invalide.' })
  type!: 'bug' | 'account' | 'other';

  @IsString()
  @Length(10, 1000, { message: 'Décrivez le problème en 10 à 1000 caractères.' })
  description!: string;
}

export class CreateReportDto {
  @IsInt()
  tripId!: number;

  @IsIn([...REPORT_TYPES], { message: 'Type de signalement invalide.' })
  type!: (typeof REPORT_TYPES)[number];

  @IsString()
  @Length(10, 1000, { message: 'Décrivez le problème en 10 à 1000 caractères.' })
  description!: string;
}
