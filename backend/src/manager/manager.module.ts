import { Module } from '@nestjs/common';
import { TripsModule } from '../trips/trips.module';
import { ManagerController, TicketsController } from './manager.controller';
import { ManagerService } from './manager.service';
import { TicketsService } from './tickets.service';

@Module({
  imports: [TripsModule],
  controllers: [ManagerController, TicketsController],
  providers: [ManagerService, TicketsService],
})
export class ManagerModule {}