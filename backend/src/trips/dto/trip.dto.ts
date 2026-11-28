import { IsDateString, IsIn, IsInt, IsOptional, IsPositive, Max, Min } from 'class-validator';


export class CreateTripDto {
  @IsInt() @IsPositive() vehicleId: number;
  @IsInt() @IsPositive() originStationId: number;
  @IsInt() @IsPositive() destinationStationId: number;
  @IsDateString() scheduledDeparture: string;
  @IsOptional() @IsInt() @Min(1) @Max(9) seatsTotal?: number;
}

export class UpdateTripStatusDto {
  // Without a decorator, ValidationPipe({ whitelist: true }) strips the field
  @IsIn(['waiting', 'boarding', 'departed', 'arrived', 'cancelled'])
  status: 'waiting' | 'boarding' | 'departed' | 'arrived' | 'cancelled';
}

export class CreateBookingDto {
  @IsInt() @Min(1) @Max(8) seats: number;
  @IsIn(['on_board', 'card']) paymentMethod: 'on_board' | 'card';
}