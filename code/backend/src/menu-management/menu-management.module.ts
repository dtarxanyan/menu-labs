import { Module } from '@nestjs/common';
import { CategoryModule } from '../category/category.module';
import { ComponentVariantModule } from '../component-variant/component-variant.module';
import { Clock } from '../common/clock';
import { DatabaseModule } from '../database/database.module';
import { DishModule } from '../dish/dish.module';
import { ImagesModule } from '../images/images.module';
import { MenuModule } from '../menu/menu.module';
import { MenuHistoryModule } from '../menu-history/menu-history.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { CategoryManagementService } from './category-management.service';
import { dishCategoryRepositoryToken } from './dish-category.repository';
import { DishManagementService } from './dish-management.service';
import { menuCategoryRepositoryToken } from './menu-category.repository';
import { MenuManagementService } from './menu-management.service';
import { PrismaDishCategoryRepository } from './prisma-dish-category.repository';
import { PrismaMenuCategoryRepository } from './prisma-menu-category.repository';
import { PublicMenuController } from './public/public-menu.controller';
import { StaffCategoryController } from './staff/staff-category.controller';
import { StaffCategoryDishController } from './staff/staff-category-dish.controller';
import { StaffDishController } from './staff/staff-dish.controller';
import { StaffMenuController } from './staff/staff-menu.controller';
import { StaffMenuCategoryController } from './staff/staff-menu-category.controller';
import { StaffRestaurantController } from './staff/staff-restaurant.controller';

/**
 * The menu put together: menus, the restaurant's publishing, every edit's history — and,
 * from ML-0016, categories, dishes and the links between them (ADR-0027).
 */
@Module({
  imports: [
    DatabaseModule,
    MenuModule,
    CategoryModule,
    DishModule,
    ComponentVariantModule,
    ImagesModule,
    RestaurantModule,
    MenuHistoryModule,
  ],
  controllers: [
    PublicMenuController,
    StaffMenuController,
    StaffCategoryController,
    StaffMenuCategoryController,
    StaffDishController,
    StaffCategoryDishController,
    StaffRestaurantController,
  ],
  providers: [
    // What time it is, for the time windows (nest-dev.md, The current time).
    Clock,
    MenuManagementService,
    CategoryManagementService,
    DishManagementService,
    // The link tables are this module's own (ADR-0027).
    {
      provide: menuCategoryRepositoryToken,
      useClass: PrismaMenuCategoryRepository,
    },
    {
      provide: dishCategoryRepositoryToken,
      useClass: PrismaDishCategoryRepository,
    },
  ],
})
export class MenuManagementModule {}
