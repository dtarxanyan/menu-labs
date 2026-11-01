import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PrismaRestaurantRepository } from './prisma-restaurant.repository';
import { restaurantRepositoryToken } from './restaurant.repository';
import { RestaurantService } from './restaurant.service';

@Module({
  imports: [DatabaseModule],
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
