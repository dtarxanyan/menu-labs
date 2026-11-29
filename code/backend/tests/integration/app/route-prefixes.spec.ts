import { Controller, Get, Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../../src/app/app.module';
import { publicEndpoints } from '../../../src/app/public-endpoints';
import {
  publicEndpoint,
  publicEndpointsToken,
} from '../../../src/auth/public-endpoint';
import { findRoutesBreakingPrefixes } from '../../support/routes';
import { startTestApp } from '../../support/test-app';

// Four routes that break the rule, beside the application's own.
@Controller('staff/prefix-check')
class StaffPrefixCheckController {
  @Get()
  openToAll() {
    return { reached: true };
  }
}

@Controller('public/prefix-check')
class PublicPrefixCheckController {
  @Get()
  leftClosed() {
    return { reached: true };
  }
}

// `guest` is not an audience: a guest calls `public/` (ML-0026).
@Controller('guest/prefix-check')
class UnknownAudienceCheckController {
  @Get()
  underUnknownAudience() {
    return { reached: true };
  }
}

@Controller('prefix-check')
class NoPrefixCheckController {
  @Get()
  anywhere() {
    return { reached: true };
  }
}

@Module({
  controllers: [
    StaffPrefixCheckController,
    PublicPrefixCheckController,
    UnknownAudienceCheckController,
    NoPrefixCheckController,
  ],
})
class PrefixCheckModule {}

describe('every route under its audience’s path (ADR-0028)', () => {
  // AC2
  it('holds for the application as it is', async () => {
    const app = await startTestApp(
      await Test.createTestingModule({
        imports: [AppModule, DiscoveryModule],
      }).compile(),
    );

    expect(findRoutesBreakingPrefixes(app)).toEqual([]);
    await app.close();
  });

  // AC2
  it('names a staff route made public, a public route left closed, one under a word that is no audience, and one under no prefix', async () => {
    const app = await startTestApp(
      await Test.createTestingModule({
        imports: [AppModule, PrefixCheckModule, DiscoveryModule],
      })
        .overrideProvider(publicEndpointsToken)
        .useValue([
          ...publicEndpoints,
          publicEndpoint({
            controller: StaffPrefixCheckController,
            method: 'openToAll',
            publicOn: 'restaurantAddress',
          }),
        ])
        .compile(),
    );

    expect(findRoutesBreakingPrefixes(app).sort()).toEqual([
      "GET /api/guest/prefix-check: under no audience's prefix, and not a shared route",
      "GET /api/prefix-check: under no audience's prefix, and not a shared route",
      'GET /api/public/prefix-check: under public/, but not on the public list',
      'GET /api/staff/prefix-check: under staff/, but on the public list',
    ]);
    await app.close();
  });
});
