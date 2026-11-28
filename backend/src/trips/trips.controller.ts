import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthUser } from '../common/auth-user';
import { CreateBookingDto, CreateTripDto, UpdateTripStatusDto } from './dto/trip.dto';
import { TrackingService } from './tracking.service';
import { TripsService } from './trips.service';

@Controller('trips')
export class TripsController {
  constructor(
    private readonly tripsService: TripsService,
    private readonly trackingService: TrackingService,
  ) {}

  /** Live position, road, progress and ETA of one louage (any logged-in user). */
  @Get(':id/tracking')
  @UseGuards(JwtAuthGuard)
  tracking(@Param('id', ParseIntPipe) id: number) {
    return this.trackingService.getTracking(id);
  }
  @Get()
  findAll() {
    return this.tripsService.findAll();
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('driver')
  mine(@CurrentUser() user: AuthUser) {
    return this.tripsService.findDriverTrips(user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('driver')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTripDto) {
    return this.tripsService.create(user, dto);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('driver')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTripStatusDto,
  ) {
    return this.tripsService.updateStatus(user, id, dto.status);
  }

  @Post(':id/bookings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('passenger')
  book(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateBookingDto,
  ) {
    return this.tripsService.book(user, id, dto);
  }

  @Get('bookings/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('passenger')
  myBookings(@CurrentUser() user: AuthUser) {
    return this.tripsService.myBookings(user);
  }

  @Patch('bookings/:id/cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('passenger')
  cancelBooking(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.tripsService.cancelBooking(user, id);
  }
}