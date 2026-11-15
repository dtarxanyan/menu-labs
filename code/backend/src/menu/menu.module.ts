import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { MenuHistoryModule } from '../menu-history/menu-history.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { MenuController } from './menu.controller';
import { menuRepositoryToken } from './menu.repository';
import { MenuService } from './menu.service';
import { menuTranslationRepositoryToken } from './menu-translation.repository';
import { PrismaMenuRepository } from './prisma-menu.repository';
import { PrismaMenuTranslationRepository } from './prisma-menu-translation.repository';

@Module({
  imports: [DatabaseModule, RestaurantModule, MenuHistoryModule],
  controllers: [MenuController],
  providers: [
    { provide: menuRepositoryToken, useClass: PrismaMenuRepository },
    {
      provide: menuTranslationRepositoryToken,
      useClass: PrismaMenuTranslationRepository,
    },
    MenuService,
  ],
  exports: [MenuService],
})
export class MenuModule {}
