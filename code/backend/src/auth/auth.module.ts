import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module';
import { publicEndpoints, publicEndpointsToken } from './public-endpoints';
import { SignedInGuard } from './signed-in.guard';

@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: publicEndpointsToken, useValue: publicEndpoints },
    { provide: APP_GUARD, useClass: SignedInGuard },
  ],
})
export class AuthModule {}
