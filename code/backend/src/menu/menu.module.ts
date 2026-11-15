import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { menuRepositoryToken } from './menu.repository';
import { MenuService } from './menu.service';
import { menuTranslationRepositoryToken } from './menu-translation.repository';
import { PrismaMenuRepository } from './prisma-menu.repository';
import { PrismaMenuTranslationRepository } from './prisma-menu-translation.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: menuRepositoryToken, useClass: PrismaMenuRepository },
    {
      provide: menuTranslationRepositoryToken,
      useClass: PrismaMenuTranslationRepository,
    },
    MenuService,
  ],
  // The repositories for `menu-management`, which puts edits together (ADR-0027).
  exports: [menuRepositoryToken, menuTranslationRepositoryToken, MenuService],
})
export class MenuModule {}
