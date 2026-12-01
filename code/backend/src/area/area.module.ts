import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { areaRepositoryToken } from './area.repository';
import { PrismaAreaRepository } from './prisma-area.repository';

/**
 * A restaurant's areas — "Hall", "Terrace" (SPEC-0003, FR1). A plain module (ADR-0027):
 * their routes, and moving their tables, are `spot-management`'s.
 */
@Module({
  imports: [DatabaseModule],
  providers: [{ provide: areaRepositoryToken, useClass: PrismaAreaRepository }],
  exports: [areaRepositoryToken],
})
export class AreaModule {}
