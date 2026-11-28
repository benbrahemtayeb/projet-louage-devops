import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateStationDto } from './dto/create-station.dto';
import { UpdateStationDto } from './dto/update-station.dto';
import { Station } from './entities/station.entity';

@Injectable()
export class StationsService {
  constructor(
    @InjectRepository(Station)
    private stationsRepo: Repository<Station>,
  ) {}

  create(dto: CreateStationDto) {
    return this.stationsRepo.save(this.stationsRepo.create(dto));
  }

  findAll() {
    return this.stationsRepo.find();
  }

  async findOne(id: number) {
    const station = await this.stationsRepo.findOneBy({ id });
    if (!station) throw new NotFoundException('Station not found');
    return station;
  }

  async update(id: number, dto: UpdateStationDto) {
    const station = await this.findOne(id);
    Object.assign(station, dto);
    return this.stationsRepo.save(station);
  }

  async remove(id: number) {
    const station = await this.findOne(id);
    return this.stationsRepo.remove(station);
  }
}