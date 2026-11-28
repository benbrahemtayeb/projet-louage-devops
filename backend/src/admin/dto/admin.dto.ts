import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Length, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class SetActiveDto {
  @IsBoolean() isActive: boolean;
}

export class SetDriverStatusDto {
  @IsIn(['pending', 'approved', 'rejected']) status: 'pending' | 'approved' | 'rejected';
}

export class CreateStaffDto {
  @IsString() @Length(1, 60) firstName: string;
  @IsString() @Length(1, 60) lastName: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @Length(8, 20) phone?: string;
  @IsString() @MinLength(8) password: string;
  @IsIn(['manager', 'admin']) role: 'manager' | 'admin';

  @ValidateIf((o) => o.role === 'manager')
  @IsInt({ message: 'Choisissez la station du responsable.' })
  stationId?: number;
}

export class AssignStationDto {
  @IsInt() stationId: number;
}

export class SetReportStatusDto {
  @IsIn(['in_review', 'resolved']) status: 'in_review' | 'resolved';

  // the answer shown to the reporter; required when the report is resolved (checked in the service)
  @IsOptional() @IsString() @MaxLength(1000) resolution?: string;
}
