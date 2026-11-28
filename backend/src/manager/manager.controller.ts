import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { IsIn, IsInt, IsPositive, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthUser } from '../common/auth-user';
import { ManagerService } from './manager.service';
import { TicketsService } from './tickets.service';

class CallNextDto {
  @IsInt() @IsPositive() destinationStationId: number;
}

class StaffStatusDto {
  @IsIn(['boarding', 'departed']) status: 'boarding' | 'departed';
}

class WalkInDto {
  @IsInt() @Min(1) @Max(8) seats: number;
}

class ValidateTicketDto {
  @IsString() @MinLength(8) @MaxLength(64) token: string;
}

@Controller('manager')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('manager')
export class ManagerController {
  constructor(private manager: ManagerService) {}

  @Get('overview')
  overview(@CurrentUser() user: AuthUser) {
    return this.manager.overview(user);
  }

  @Post('queue/call-next')
  @HttpCode(200)
  callNext(@CurrentUser() user: AuthUser, @Body() dto: CallNextDto) {
    return this.manager.callNext(user, dto.destinationStationId);
  }

  @Patch('trips/:id/status')
  status(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: StaffStatusDto) {
    return this.manager.changeStatus(user, id, dto.status);
  }

  @Post('trips/:id/walk-ins')
  walkIn(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: WalkInDto) {
    return this.manager.addWalkIn(user, id, dto.seats);
  }

  @Delete('walk-ins/:id')
  removeWalkIn(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.manager.removeWalkIn(user, id);
  }
}

@Controller('tickets')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('manager', 'driver')
export class TicketsController {
  constructor(private tickets: TicketsService) {}

  @Post('validate')
  @HttpCode(200)
  validate(@CurrentUser() user: AuthUser, @Body() dto: ValidateTicketDto) {
    return this.tickets.validate(user, dto.token);
  }
}