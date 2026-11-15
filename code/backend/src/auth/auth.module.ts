import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CompanyModule } from '../company/company.module';
import { DatabaseModule } from '../database/database.module';
import { DomainModule } from '../domain/domain.module';
import { MenuModule } from '../menu/menu.module';
import { PagesModule } from '../pages/pages.module';
import { RbacModule } from '../rbac/rbac.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { failedSignInRepositoryToken } from './failed-sign-in.repository';
import { identityRepositoryToken } from './identity.repository';
import { oneTimeCodeRepositoryToken } from './one-time-code.repository';
import { PrismaFailedSignInRepository } from './prisma-failed-sign-in.repository';
import { PrismaIdentityRepository } from './prisma-identity.repository';
import { PrismaOneTimeCodeRepository } from './prisma-one-time-code.repository';
import { PrismaSignInRepository } from './prisma-sign-in.repository';
import { PrismaTokenRepository } from './prisma-token.repository';
import { publicEndpoints, publicEndpointsToken } from './public-endpoints';
import { SessionService } from './session.service';
import { SessionCookies } from './session-cookies';
import { signInRepositoryToken } from './sign-in.repository';
import { SignedInGuard } from './signed-in.guard';
import { tokenRepositoryToken } from './token.repository';

@Module({
  imports: [
    DatabaseModule,
    CompanyModule,
    DomainModule,
    RestaurantModule,
    MenuModule,
    RbacModule,
    PagesModule,
  ],
  controllers: [AuthController],
  providers: [
    { provide: publicEndpointsToken, useValue: publicEndpoints },
    { provide: APP_GUARD, useClass: SignedInGuard },
    AuthService,
    SessionService,
    SessionCookies,
    { provide: identityRepositoryToken, useClass: PrismaIdentityRepository },
    {
      provide: oneTimeCodeRepositoryToken,
      useClass: PrismaOneTimeCodeRepository,
    },
    { provide: signInRepositoryToken, useClass: PrismaSignInRepository },
    { provide: tokenRepositoryToken, useClass: PrismaTokenRepository },
    {
      provide: failedSignInRepositoryToken,
      useClass: PrismaFailedSignInRepository,
    },
  ],
})
export class AuthModule {}
