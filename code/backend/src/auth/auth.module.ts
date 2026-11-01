import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module';
import { identityRepositoryToken } from './identity.repository';
import { oneTimeCodeRepositoryToken } from './one-time-code.repository';
import { PrismaIdentityRepository } from './prisma-identity.repository';
import { PrismaOneTimeCodeRepository } from './prisma-one-time-code.repository';
import { publicEndpoints, publicEndpointsToken } from './public-endpoints';
import { SignedInGuard } from './signed-in.guard';

@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: publicEndpointsToken, useValue: publicEndpoints },
    { provide: APP_GUARD, useClass: SignedInGuard },
    { provide: identityRepositoryToken, useClass: PrismaIdentityRepository },
    {
      provide: oneTimeCodeRepositoryToken,
      useClass: PrismaOneTimeCodeRepository,
    },
  ],
})
export class AuthModule {}
