import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { MenuModule } from '../menu/menu.module';
import { MenuHistoryModule } from '../menu-history/menu-history.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { MenuManagementService } from './menu-management.service';
import { PublicMenuController } from './public/public-menu.controller';
import { StaffMenuController } from './staff/staff-menu.controller';
import { StaffRestaurantController } from './staff/staff-restaurant.controller';

/**
 * The menu put together: menus, the restaurant's publishing, every edit's history — and,
 * from ML-0016, categories, dishes and the links between them (ADR-0027).
 */
@Module({
  imports: [DatabaseModule, MenuModule, RestaurantModule, MenuHistoryModule],
  controllers: [
    PublicMenuController,
    StaffMenuController,
    StaffRestaurantController,
  ],
  providers: [MenuManagementService],
})
export class MenuManagementModule {}
