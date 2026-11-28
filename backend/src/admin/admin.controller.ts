import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../common/auth-user';
import { AdminService } from './admin.service';
import { AssignStationDto, CreateStaffDto, SetActiveDto, SetDriverStatusDto, SetReportStatusDto } from './dto/admin.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminController {
  constructor(private admin: AdminService) {}

  @Get('users')
  users(@Query('role') role?: string, @Query('q') q?: string) {
    return this.admin.listUsers(role, q);
  }

  @Post('users')
  createStaff(@Body() dto: CreateStaffDto) {
    return this.admin.createStaff(dto);
  }

  @Patch('users/:id/active')
  setActive(@Param('id', ParseIntPipe) id: number, @Body() dto: SetActiveDto, @CurrentUser() me: AuthUser) {
    return this.admin.setActive(id, dto.isActive, me.id);
  }

  @Patch('users/:id/station')
  assignStation(@Param('id', ParseIntPipe) id: number, @Body() dto: AssignStationDto) {
    return this.admin.assignStation(id, dto);
  }

  @Get('drivers')
  drivers(@Query('status') status?: string) {
    return this.admin.listDrivers(status);
  }

  @Patch('drivers/:id/status')
  driverStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: SetDriverStatusDto) {
    return this.admin.setDriverStatus(id, dto.status);
  }

  @Get('reports')
  reports(@Query('status') status?: string) {
    return this.admin.listReports(status);
  }

  @Patch('reports/:id/status')
  reportStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: SetReportStatusDto) {
    return this.admin.setReportStatus(id, dto.status, dto.resolution);
  }

  @Get('stats')
  stats() {
    return this.admin.stats();
  }
}
