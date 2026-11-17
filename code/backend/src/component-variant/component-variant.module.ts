import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { componentVariantRepositoryToken } from './component-variant.repository';
import { ComponentVariantService } from './component-variant.service';
import { PrismaComponentVariantRepository } from './prisma-component-variant.repository';

/**
 * Which variant of each kind of component a restaurant's pages are drawn with. A plain
 * module (ADR-0027): the pages that carry the variants are `menu-management`'s.
 */
@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: componentVariantRepositoryToken,
      useClass: PrismaComponentVariantRepository,
    },
    ComponentVariantService,
  ],
  exports: [ComponentVariantService],
})
export class ComponentVariantModule {}
