import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { MenuHistoryModule } from '../menu-history/menu-history.module';
import { PrismaRestaurantRepository } from './prisma-restaurant.repository';
import { RestaurantController } from './restaurant.controller';
import { restaurantRepositoryToken } from './restaurant.repository';
import { RestaurantService } from './restaurant.service';

@Module({
  imports: [DatabaseModule, MenuHistoryModule],
  controllers: [RestaurantController],
  providers: [
    {
      provide: restaurantRepositoryToken,
      useClass: PrismaRestaurantRepository,
    },
    RestaurantService,
  ],
  exports: [restaurantRepositoryToken, RestaurantService],
})
export class RestaurantModule {}
