import { setTimeout as wait } from 'node:timers/promises';
import {
  All,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { seedDatabase } from '../../../prisma/seed';
import { AppModule } from '../../../src/app/app.module';
import {
  publicEndpoint,
  publicEndpointsToken,
} from '../../../src/auth/public-endpoints';
import { DatabaseModule } from '../../../src/database/database.module';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { RestaurantModule } from '../../../src/restaurant/restaurant.module';
import {
  restaurantRepositoryToken,
  type RestaurantRepository,
} from '../../../src/restaurant/restaurant.repository';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { startTestApp } from '../../support/test-app';
import {
  createTestCompany,
  removeTestPartner,
  testRestaurantSettings,
} from '../../support/test-data';

// The global setup copies it from code/backend/.env.example.
const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;

const notFoundBody = { statusCode: 404, message: 'notFound' };

/**
 * Stands in for a real endpoint, which this story does not add: it reports the scope the
 * request runs in and the restaurants that scope sees.
 */
@Controller('scope-check')
class ScopeCheckController {
  static calls = 0;

  constructor(
    private readonly scopeContext: ScopeContextService,
    @Inject(restaurantRepositoryToken)
    private readonly restaurants: RestaurantRepository,
  ) {}

  @Get()
  async check() {
    ScopeCheckController.calls += 1;
    const scope = this.scopeContext.currentScope();
    // A pause between reading the scope and querying, so requests sent together overlap.
    await wait(20);
    const restaurants = await this.restaurants.listRestaurants();
    return {
      scope,
      restaurantIds: restaurants.map((restaurant) => restaurant.id).sort(),
    };
  }

  /** Answers any method, so a 404 can only come from the middleware. */
  @All('any-method')
  @HttpCode(HttpStatus.OK)
  anyMethod() {
    ScopeCheckController.calls += 1;
    return { scope: this.scopeContext.currentScope() };
  }
}

/** A route at the bare `/api`, which the middleware's route patterns must cover too. */
@Controller()
class RootCheckController {
  @Get()
  check() {
    return { reached: true };
  }
}

describe('RequestContextMiddleware, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let menuLabsPartnerId: string;
  let demoRestaurantId: string;
  let secondRestaurantId: string;

  beforeAll(async () => {
    const testingModule = await Test.createTestingModule({
      imports: [AppModule, DatabaseModule, RestaurantModule],
      controllers: [ScopeCheckController, RootCheckController],
    })
      // This test is about the scope, not signing in: its routes are open everywhere.
      .overrideProvider(publicEndpointsToken)
      .useValue([
        publicEndpoint({
          controller: ScopeCheckController,
          method: 'check',
          publicOn: ['partnerDomain', 'restaurantAddress'],
        }),
        publicEndpoint({
          controller: ScopeCheckController,
          method: 'anyMethod',
          publicOn: ['partnerDomain', 'restaurantAddress'],
        }),
        publicEndpoint({
          controller: RootCheckController,
          method: 'check',
          publicOn: ['partnerDomain', 'restaurantAddress'],
        }),
      ])
      .compile();
    app = await startTestApp(testingModule);

    await seedDatabase(owner);
    ({ partnerId: menuLabsPartnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: 'menulabs.localhost' },
    }));
    ({ id: demoRestaurantId } = await owner.restaurant.findUniqueOrThrow({
      where: {
        partnerId_slug: { partnerId: menuLabsPartnerId, slug: 'demo' },
      },
    }));
    const { companyId } = await createTestCompany(owner, menuLabsPartnerId);
    ({ id: secondRestaurantId } = await owner.restaurant.create({
      data: {
        partnerId: menuLabsPartnerId,
        companyId,
        name: 'Second Restaurant',
        slug: 'second',
        ...testRestaurantSettings,
      },
    }));
  });

  afterAll(async () => {
    await removeTestPartner(owner, menuLabsPartnerId);
    await owner.$disconnect();
    await app.close();
  });

  const checkScope = (requestHost: string) =>
    request(app.getHttpServer())
      .get('/api/scope-check')
      .set(requestHostHeader, requestHost);

  // AC1
  it('gives menulabs.localhost the partner alone, which sees all its restaurants', async () => {
    const response = await checkScope('menulabs.localhost').expect(200);

    expect(response.body).toEqual({
      scope: { partnerId: menuLabsPartnerId },
      restaurantIds: [demoRestaurantId, secondRestaurantId].sort(),
    });
  });

  // AC2
  it('gives demo.menulabs.localhost the partner and Demo Restaurant, which sees only itself', async () => {
    const response = await checkScope('demo.menulabs.localhost').expect(200);

    expect(response.body).toEqual({
      scope: { partnerId: menuLabsPartnerId, restaurantId: demoRestaurantId },
      restaurantIds: [demoRestaurantId],
    });
  });

  it('ignores the port and the letter case of the address', async () => {
    const response = await checkScope('Demo.MenuLabs.localhost:4300').expect(
      200,
    );

    expect(response.body.restaurantIds).toEqual([demoRestaurantId]);
  });

  // AC3
  it.each([
    ['no header and its own host, which no partner has', undefined],
    ['an address no partner has', 'nobody.localhost'],
    ['a slug MenuLabs does not have', 'nobody.menulabs.localhost'],
  ])(
    'answers 404 to %s, and the route never runs',
    async (_case, requestHost) => {
      const callsBefore = ScopeCheckController.calls;
      const scopeCheck = request(app.getHttpServer()).get('/api/scope-check');

      await (
        requestHost === undefined
          ? scopeCheck
          : scopeCheck.set(requestHostHeader, requestHost)
      ).expect(404, notFoundBody);

      expect(ScopeCheckController.calls).toBe(callsBefore);
    },
  );

  // ML-0007 review: a browser going to a page cannot add the header (ADR-0016)
  it('resolves a GET with no header from its own host, port and all', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/scope-check')
      .set('Host', 'Demo.MenuLabs.localhost:3000')
      .expect(200);

    expect(response.body).toEqual({
      scope: { partnerId: menuLabsPartnerId, restaurantId: demoRestaurantId },
      restaurantIds: [demoRestaurantId],
    });
  });

  // ML-0007 step 8: a form on another site cannot send the header, so it must not pass
  it.each([['POST'], ['PUT'], ['PATCH'], ['DELETE']])(
    'answers 404 to a %s with no header, however its host resolves, and the route never runs',
    async (method) => {
      const callsBefore = ScopeCheckController.calls;

      await request(app.getHttpServer())
        [method.toLowerCase() as 'post' | 'put' | 'patch' | 'delete'](
          '/api/scope-check/any-method',
        )
        .set('Host', 'demo.menulabs.localhost')
        .expect(404, notFoundBody);

      expect(ScopeCheckController.calls).toBe(callsBefore);
    },
  );

  it('lets the same POST through when it carries the header', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/scope-check/any-method')
      .set('Host', 'demo.menulabs.localhost')
      .set(requestHostHeader, 'demo.menulabs.localhost')
      .expect(200);

    expect(response.body.scope).toEqual({
      partnerId: menuLabsPartnerId,
      restaurantId: demoRestaurantId,
    });
  });

  it('takes the header over the host when both are there', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/scope-check')
      .set('Host', 'demo.menulabs.localhost')
      .set(requestHostHeader, 'menulabs.localhost')
      .expect(200);

    expect(response.body.scope).toEqual({ partnerId: menuLabsPartnerId });
  });

  it('covers the bare /api route as well', async () => {
    await request(app.getHttpServer()).get('/api').expect(404, notFoundBody);
    await request(app.getHttpServer())
      .get('/api')
      .set(requestHostHeader, 'menulabs.localhost')
      .expect(200, { reached: true });
  });

  // AC4
  it('keeps requests in flight at the same time in their own restaurants', async () => {
    const restaurantsByAddress = {
      'demo.menulabs.localhost': demoRestaurantId,
      'second.menulabs.localhost': secondRestaurantId,
    };
    const addresses = Array.from({ length: 20 }, (_, index) =>
      index % 2 === 0 ? 'demo.menulabs.localhost' : 'second.menulabs.localhost',
    );

    const responses = await Promise.all(
      addresses.map((address) => checkScope(address).expect(200)),
    );

    responses.forEach((response, index) => {
      const ownRestaurantId =
        restaurantsByAddress[
          addresses[index] as keyof typeof restaurantsByAddress
        ];
      expect(response.body).toEqual({
        scope: { partnerId: menuLabsPartnerId, restaurantId: ownRestaurantId },
        restaurantIds: [ownRestaurantId],
      });
    });
  });
});
