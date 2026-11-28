import { Module } from '@nestjs/common';
import { ReportsController, ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

@Module({
  controllers: [ReviewsController, ReportsController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
