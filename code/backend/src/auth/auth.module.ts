import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CompanyModule } from '../company/company.module';
import { DatabaseModule } from '../database/database.module';
import { RbacModule } from '../rbac/rbac.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { identityRepositoryToken } from './identity.repository';
import { oneTimeCodeRepositoryToken } from './one-time-code.repository';
import { PrismaIdentityRepository } from './prisma-identity.repository';
import { PrismaOneTimeCodeRepository } from './prisma-one-time-code.repository';
import { publicEndpoints, publicEndpointsToken } from './public-endpoints';
import { SignedInGuard } from './signed-in.guard';

@Module({
  imports: [DatabaseModule, CompanyModule, RestaurantModule, RbacModule],
  controllers: [AuthController],
  providers: [
    { provide: publicEndpointsToken, useValue: publicEndpoints },
    { provide: APP_GUARD, useClass: SignedInGuard },
    AuthService,
    { provide: identityRepositoryToken, useClass: PrismaIdentityRepository },
    {
      provide: oneTimeCodeRepositoryToken,
      useClass: PrismaOneTimeCodeRepository,
    },
  ],
})
export class AuthModule {}
