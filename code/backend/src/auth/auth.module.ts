import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AreaModule } from '../area/area.module';
import { CompanyModule } from '../company/company.module';
import { DatabaseModule } from '../database/database.module';
import { GuestModule } from '../guest/guest.module';
import { MenuModule } from '../menu/menu.module';
import { PagesModule } from '../pages/pages.module';
import { RbacModule } from '../rbac/rbac.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { SpotModule } from '../spot/spot.module';
import { AddressScopeService } from './address-scope.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GuestCookie } from './guest-cookie';
import { PermissionGate } from './permission-gate';
import { failedSignInRepositoryToken } from './failed-sign-in.repository';
import { identityRepositoryToken } from './identity.repository';
import { oneTimeCodeRepositoryToken } from './one-time-code.repository';
import { PrismaFailedSignInRepository } from './prisma-failed-sign-in.repository';
import { PrismaIdentityRepository } from './prisma-identity.repository';
import { PrismaOneTimeCodeRepository } from './prisma-one-time-code.repository';
import { PrismaSignInRepository } from './prisma-sign-in.repository';
import { PrismaTokenRepository } from './prisma-token.repository';
import { PublicSpotController } from './public/public-spot.controller';
import { RbacController } from './rbac.controller';
import { ScanService } from './scan.service';
import { SessionService } from './session.service';
import { SessionCookies } from './session-cookies';
import { signInRepositoryToken } from './sign-in.repository';
import { SignedInGuard } from './signed-in.guard';
import { tokenRepositoryToken } from './token.repository';

@Module({
  imports: [
    DatabaseModule,
    CompanyModule,
    RestaurantModule,
    MenuModule,
    RbacModule,
    PagesModule,
    // The scan (ADR-0033, point 7).
    GuestModule,
    SpotModule,
    AreaModule,
  ],
  controllers: [AuthController, RbacController, PublicSpotController],
  providers: [
    { provide: APP_GUARD, useClass: SignedInGuard },
    AuthService,
    ScanService,
    GuestCookie,
    AddressScopeService,
    PermissionGate,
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
  // For the request-context middleware, which `AppModule` applies to every route.
  exports: [AddressScopeService],
})
export class AuthModule {}
