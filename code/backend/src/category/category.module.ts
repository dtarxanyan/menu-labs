import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { categoryRepositoryToken } from './category.repository';
import { categoryTranslationRepositoryToken } from './category-translation.repository';
import { PrismaCategoryRepository } from './prisma-category.repository';
import { PrismaCategoryTranslationRepository } from './prisma-category-translation.repository';

/**
 * A restaurant's categories and their texts. A plain module (ADR-0027): their places in
 * menus, every edit and its history are `menu-management`'s.
 */
@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: categoryRepositoryToken, useClass: PrismaCategoryRepository },
    {
      provide: categoryTranslationRepositoryToken,
      useClass: PrismaCategoryTranslationRepository,
    },
  ],
  exports: [categoryRepositoryToken, categoryTranslationRepositoryToken],
})
export class CategoryModule {}
