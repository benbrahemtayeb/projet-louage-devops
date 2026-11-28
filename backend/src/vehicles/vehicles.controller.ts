import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../common/auth-user';
import { VehiclesService } from './vehicles.service';
import { CreateOwnVehicleDto, CreateVehicleDto, UpdateVehicleDto } from './vehicles.dto';

@Controller('vehicles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VehiclesController {
  constructor(private vehicles: VehiclesService) {}

  @Get()
  @Roles('admin', 'driver')
  findAll(@CurrentUser() user: AuthUser) {
    return this.vehicles.findAll(user);
  }

  @Post('mine')
  @Roles('driver')
  createMine(@CurrentUser() user: AuthUser, @Body() dto: CreateOwnVehicleDto) {
    return this.vehicles.createForDriver(user, dto);
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateVehicleDto) {
    return this.vehicles.create(dto);
  }

  @Patch(':id')
  @Roles('admin')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateVehicleDto) {
    return this.vehicles.update(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.vehicles.remove(id);
  }
}
