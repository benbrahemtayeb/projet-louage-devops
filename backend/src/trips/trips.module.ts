import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { RouteGeometryService } from './route-geometry.service';
import { SimulatorService } from './simulator.service';
import { TrackingService } from './tracking.service';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';

@Module({
  imports: [PaymentsModule],
  controllers: [TripsController],
  providers: [TripsService, TrackingService, RouteGeometryService, SimulatorService],
  exports: [TripsService],
})
export class TripsModule {}