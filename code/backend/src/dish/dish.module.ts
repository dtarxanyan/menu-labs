import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { dishRepositoryToken } from './dish.repository';
import { dishTranslationRepositoryToken } from './dish-translation.repository';
import { PrismaDishRepository } from './prisma-dish.repository';
import { PrismaDishTranslationRepository } from './prisma-dish-translation.repository';

/**
 * A restaurant's dishes and their texts. A plain module (ADR-0027): their places in
 * categories, every edit and its history are `menu-management`'s.
 */
@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: dishRepositoryToken, useClass: PrismaDishRepository },
    {
      provide: dishTranslationRepositoryToken,
      useClass: PrismaDishTranslationRepository,
    },
  ],
  exports: [dishRepositoryToken, dishTranslationRepositoryToken],
})
export class DishModule {}
