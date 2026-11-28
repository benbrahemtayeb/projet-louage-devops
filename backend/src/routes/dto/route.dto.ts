import { IsInt, IsNumber, IsPositive, Max, Min } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';

export class CreateRouteDto {
  @IsInt() originStationId: number;
  @IsInt() destinationStationId: number;
  @IsNumber() @IsPositive() @Max(2000) distanceKm: number;
  @IsInt() @Min(5) @Max(1440) baseDurationMin: number;
  @IsNumber() @IsPositive() @Max(1000) fare: number;
}
export class UpdateRouteDto extends PartialType(CreateRouteDto) {}
