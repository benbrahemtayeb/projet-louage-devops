import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../common/auth-user';
import { ReviewsService } from './reviews.service';
import { CreateReportDto, CreateReviewDto, CreateSupportReportDto } from './reviews.dto';

@Controller('reviews')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReviewsController {
  constructor(private reviews: ReviewsService) {}

  @Post()
  @Roles('passenger')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReviewDto) {
    return this.reviews.createReview(user, dto);
  }

  @Get('driver')
  @Roles('driver')
  driver(@CurrentUser() user: AuthUser) {
    return this.reviews.driverSummary(user);
  }
}

@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  constructor(private reviews: ReviewsService) {}

  // incident on a trip
  @Post()
  @Roles('passenger')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReportDto) {
    return this.reviews.createReport(user, dto);
  }

  // bug / account problem, from the profile page
  @Post('bug')
  @Roles('passenger', 'driver', 'manager')
  bug(@CurrentUser() user: AuthUser, @Body() dto: CreateSupportReportDto) {
    return this.reviews.createSupportReport(user, dto);
  }

  // "Mes signalements"
  @Get('mine')
  @Roles('passenger', 'driver', 'manager')
  mine(@CurrentUser() user: AuthUser) {
    return this.reviews.myReports(user);
  }
}
