import { Module } from '@nestjs/common';
import { AreaModule } from '../area/area.module';
import { DatabaseModule } from '../database/database.module';
import { GuestModule } from '../guest/guest.module';
import { MenuModule } from '../menu/menu.module';
import { PagesModule } from '../pages/pages.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { SpotModule } from '../spot/spot.module';
import { SpotManagementService } from './spot-management.service';
import { StaffAreaController } from './staff/staff-area.controller';
import { StaffSpotController } from './staff/staff-spot.controller';

/**
 * A restaurant's areas and tables put together: their routes, the menus they open, moving
 * tables between areas (SPEC-0003; ADR-0027).
 */
@Module({
  imports: [
    DatabaseModule,
    SpotModule,
    AreaModule,
    MenuModule,
    RestaurantModule,
    GuestModule,
    PagesModule,
  ],
  controllers: [StaffSpotController, StaffAreaController],
  providers: [SpotManagementService],
})
export class SpotManagementModule {}
