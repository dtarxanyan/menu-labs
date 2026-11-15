import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { menuHistoryRepositoryToken } from './menu-history.repository';
import { MenuHistoryService } from './menu-history.service';
import { PrismaMenuHistoryRepository } from './prisma-menu-history.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: menuHistoryRepositoryToken,
      useClass: PrismaMenuHistoryRepository,
    },
    MenuHistoryService,
  ],
  exports: [MenuHistoryService],
})
export class MenuHistoryModule {}
