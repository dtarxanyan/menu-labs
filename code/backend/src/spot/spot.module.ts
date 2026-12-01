import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PrismaSpotRepository } from './prisma-spot.repository';
import { spotRepositoryToken } from './spot.repository';

/**
 * A restaurant's tables — `spots` (ADR-0032). A plain module (ADR-0027): their routes and
 * what ties them to areas and menus are `spot-management`'s.
 */
@Module({
  imports: [DatabaseModule],
  providers: [{ provide: spotRepositoryToken, useClass: PrismaSpotRepository }],
  exports: [spotRepositoryToken],
})
export class SpotModule {}
