import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { guestRepositoryToken } from './guest.repository';
import { PrismaGuestRepository } from './prisma-guest.repository';

/**
 * The partner's guests — known by a cookie, each with a `public` identity and a current
 * table (ADR-0033). A plain module (ADR-0027): the scan that makes them is `auth`'s.
 */
@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: guestRepositoryToken, useClass: PrismaGuestRepository },
  ],
  exports: [guestRepositoryToken],
})
export class GuestModule {}
