import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';

export class CreateVehicleDto {
  @IsString() @Length(3, 20) plate: string;
  @IsInt() driverId: number;
  @IsOptional() @IsString() @Length(1, 60) model?: string;
  @IsOptional() @IsInt() @Min(1) @Max(9) capacity?: number;
  @IsOptional() @IsIn(['active', 'inactive', 'maintenance']) status?: 'active' | 'inactive' | 'maintenance';
}
export class CreateOwnVehicleDto {
  @IsString() @Length(3, 20) plate: string;
  @IsOptional() @IsString() @Length(1, 60) model?: string;
  @IsOptional() @IsInt() @Min(1) @Max(9) capacity?: number;
}
export class UpdateVehicleDto extends PartialType(CreateVehicleDto) {}
