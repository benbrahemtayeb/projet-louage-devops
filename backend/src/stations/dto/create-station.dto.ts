import { IsLatitude, IsLongitude, IsOptional, IsString, Length } from 'class-validator';

export class CreateStationDto {
  @IsString() @Length(2, 100) name: string;
  @IsString() @Length(2, 100) city: string;
  @IsOptional() @IsString() @Length(0, 200) address?: string;
  @IsLatitude() latitude: number;
  @IsLongitude() longitude: number;
}
