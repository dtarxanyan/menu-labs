import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { domainRepositoryToken } from './domain.repository';
import { DomainService } from './domain.service';
import { PrismaDomainRepository } from './prisma-domain.repository';

@Module({
  imports: [DatabaseModule, RestaurantModule],
  providers: [
    { provide: domainRepositoryToken, useClass: PrismaDomainRepository },
    DomainService,
  ],
  exports: [domainRepositoryToken, DomainService],
})
export class DomainModule {}
