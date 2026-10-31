import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PrismaRestaurantRepository } from './prisma-restaurant.repository';
import { restaurantRepositoryToken } from './restaurant.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: restaurantRepositoryToken,
      useClass: PrismaRestaurantRepository,
    },
  ],
  exports: [restaurantRepositoryToken],
})
export class RestaurantModule {}
