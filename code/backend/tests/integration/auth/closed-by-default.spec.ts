import {
  Controller,
  Get,
  Module,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { seedDatabase } from '../../../prisma/seed';
import { AppModule } from '../../../src/app/app.module';
import { publicEndpoints } from '../../../src/app/public-endpoints';
import {
  publicEndpoint,
  publicEndpointsToken,
} from '../../../src/auth/public-endpoint';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { findRoutesOpenWithoutSignIn, listRoutes } from '../../support/routes';
import { startTestApp } from '../../support/test-app';
import { removeTestPartner } from '../../support/test-data';

// The global setup copies it from code/backend/.env.example.
const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const addresses = {
  partnerDomain: 'menulabs.localhost',
  restaurantAddress: 'demo.menulabs.localhost',
  unknownRestaurantAddress: 'nobody.menulabs.localhost',
};

/**
 * Routes of every shape the walker must reach, beside the application's own. One of them
 * is public on partner domains.
 */
@Controller('walker-check')
class WalkerCheckController {
  @Get('public-on-partner-domains')
  publicOnPartnerDomains() {
    return { reached: true };
  }

  @Get(':id')
  readOne() {
    return { reached: true };
  }

  @Post()
  create() {
    return { reached: true };
  }
}

/**
 * The same routes in an application with no guard at all: every one is open. It still
 * has the settings, from the environment the global setup prepared, because
 * `startTestApp` shapes it as `main.ts` does and reads APP_ENV.
 */
@Module({
  imports: [ConfigModule.forRoot({ ignoreEnvFile: true })],
  controllers: [WalkerCheckController],
})
class UnguardedModule {}

const startApp = async (
  imports: NonNullable<
    Parameters<typeof Test.createTestingModule>[0]['imports']
  >,
  withPublicList: boolean,
): Promise<INestApplication> => {
  const builder = Test.createTestingModule({
    imports: [...imports, DiscoveryModule],
  });
  if (withPublicList) {
    // The real list, plus the test's own public route.
    builder.overrideProvider(publicEndpointsToken).useValue([
      ...publicEndpoints,
      publicEndpoint({
        controller: WalkerCheckController,
        method: 'publicOnPartnerDomains',
        publicOn: 'partnerDomain',
      }),
    ]);
  }
  return startTestApp(await builder.compile());
};

describe('every route is closed unless it is public', () => {
  const owner = createOwnerPrisma();
  let menuLabsPartnerId: string;

  beforeAll(async () => {
    await seedDatabase(owner);
    ({ partnerId: menuLabsPartnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: 'menulabs.localhost' },
    }));
  });

  afterAll(async () => {
    await removeTestPartner(owner, menuLabsPartnerId);
    await owner.$disconnect();
  });

  describe('the real application', () => {
    let app: INestApplication;

    beforeAll(async () => {
      @Module({ controllers: [WalkerCheckController] })
      class WalkerCheckModule {}
      app = await startApp([AppModule, WalkerCheckModule], true);
    });

    afterAll(async () => {
      await app.close();
    });

    // AC1
    it('answers 401 everywhere a route is not public — 404 where no restaurant is — on every kind of address', async () => {
      await expect(
        findRoutesOpenWithoutSignIn(app, { requestHostHeader, addresses }),
      ).resolves.toEqual([]);
    });

    it('walks every route the application has', () => {
      expect(
        listRoutes(app)
          .filter((route) => route.controller === WalkerCheckController)
          .map((route) => `${route.httpMethod} ${route.path}`)
          .sort(),
      ).toEqual([
        'GET /api/walker-check/placeholder',
        'GET /api/walker-check/public-on-partner-domains',
        'POST /api/walker-check',
      ]);
    });

    it("walks the application's own routes too", () => {
      expect(
        listRoutes(app).map((route) => `${route.httpMethod} ${route.path}`),
      ).toContain('POST /api/auth/sign-up');
    });
  });

  // AC2
  it('names every route that answers without a sign-in where it is not public', async () => {
    const app = await startApp([UnguardedModule], false);
    try {
      const openRoutes = await findRoutesOpenWithoutSignIn(app, {
        requestHostHeader,
        addresses,
      });

      expect(openRoutes).toEqual(
        expect.arrayContaining([
          'POST /api/walker-check on partnerDomain answered 201',
          'POST /api/walker-check on restaurantAddress answered 201',
          'POST /api/walker-check on unknownRestaurantAddress answered 201',
          'GET /api/walker-check/placeholder on partnerDomain answered 200',
        ]),
      );
      // Three routes, on each of the three kinds of address.
      expect(openRoutes).toHaveLength(9);
    } finally {
      await app.close();
    }
  });
});
