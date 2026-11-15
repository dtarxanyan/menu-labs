import type { TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../../src/database/prisma.service';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { RestaurantModule } from '../../../src/restaurant/restaurant.module';
import {
  restaurantRepositoryToken,
  type RestaurantRepository,
} from '../../../src/restaurant/restaurant.repository';
import { restaurantIdsSeenByApiRoleSql } from '../../support/api-role-sql';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
  testRestaurantSettings,
} from '../../support/test-data';

const sorted = (ids: string[]) => [...ids].sort();

describe('PrismaRestaurantRepository', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let restaurants: RestaurantRepository;
  let scopeContext: ScopeContextService;
  let prisma: PrismaService;

  // Partner A has two restaurants, partner B one.
  let partnerA: string;
  let partnerB: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let restaurantB1: string;
  let companyB: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(RestaurantModule);
    await testingModule.init();
    restaurants = testingModule.get(restaurantRepositoryToken);
    scopeContext = testingModule.get(ScopeContextService);
    prisma = testingModule.get(PrismaService);

    ({ partnerId: partnerA } = await createTestPartner(owner));
    ({ partnerId: partnerB } = await createTestPartner(owner));
    ({ restaurantId: restaurantA1 } = await createTestRestaurant(
      owner,
      partnerA,
    ));
    ({ restaurantId: restaurantA2 } = await createTestRestaurant(
      owner,
      partnerA,
    ));
    ({ restaurantId: restaurantB1, companyId: companyB } =
      await createTestRestaurant(owner, partnerB));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerA);
    await removeTestPartner(owner, partnerB);
    await owner.$disconnect();
    await testingModule.close();
  });

  const listIdsInScope = async (scope: {
    partnerId: string;
    restaurantId?: string;
  }) =>
    sorted(
      (
        await scopeContext.runWithScope(scope, () =>
          restaurants.listRestaurants(),
        )
      ).map((restaurant) => restaurant.id),
    );

  describe('a partner sees only its own restaurants', () => {
    // AC4 — the application's scoping
    it('through the repository', async () => {
      expect(await listIdsInScope({ partnerId: partnerA })).toEqual(
        sorted([restaurantA1, restaurantA2]),
      );
      expect(await listIdsInScope({ partnerId: partnerB })).toEqual([
        restaurantB1,
      ]);
    });

    // AC4 — the database's policy, with the application bypassed
    it('through raw SQL that bypasses the application', async () => {
      expect(
        await restaurantIdsSeenByApiRoleSql({ partnerId: partnerA }),
      ).toEqual(sorted([restaurantA1, restaurantA2]));
      expect(
        await restaurantIdsSeenByApiRoleSql({ partnerId: partnerB }),
      ).toEqual([restaurantB1]);
    });
  });

  describe('a restaurant sees only itself; its partner sees all its restaurants', () => {
    // AC5 — the application's scoping
    it('through the repository', async () => {
      expect(
        await listIdsInScope({
          partnerId: partnerA,
          restaurantId: restaurantA1,
        }),
      ).toEqual([restaurantA1]);
      expect(await listIdsInScope({ partnerId: partnerA })).toEqual(
        sorted([restaurantA1, restaurantA2]),
      );
    });

    // AC5 — the database's self-scoping policy
    it('through raw SQL that bypasses the application', async () => {
      expect(
        await restaurantIdsSeenByApiRoleSql({
          partnerId: partnerA,
          restaurantId: restaurantA1,
        }),
      ).toEqual([restaurantA1]);
    });

    it("cannot reach another partner's restaurant by naming it as the restaurant in scope", async () => {
      expect(
        await listIdsInScope({
          partnerId: partnerA,
          restaurantId: restaurantB1,
        }),
      ).toEqual([]);
      expect(
        await restaurantIdsSeenByApiRoleSql({
          partnerId: partnerA,
          restaurantId: restaurantB1,
        }),
      ).toEqual([]);
    });
  });

  describe('findRestaurantIdBySlug', () => {
    let sharedSlug: string;
    let restaurantBWithSharedSlug: string;

    beforeAll(async () => {
      ({ slug: sharedSlug } = await owner.restaurant.findUniqueOrThrow({
        where: { id: restaurantA1 },
      }));
      // Slugs are unique only within a partner, so partner B may use A's.
      ({ id: restaurantBWithSharedSlug } = await owner.restaurant.create({
        data: {
          partnerId: partnerB,
          companyId: companyB,
          name: 'Same Slug',
          slug: sharedSlug,
          ...testRestaurantSettings,
        },
      }));
    });

    const findInScope = (partnerId: string, slug: string) =>
      scopeContext.runWithScope({ partnerId }, () =>
        restaurants.findRestaurantIdBySlug(slug),
      );

    it("finds the restaurant with that slug among the partner's own", async () => {
      expect(await findInScope(partnerA, sharedSlug)).toBe(restaurantA1);
      expect(await findInScope(partnerB, sharedSlug)).toBe(
        restaurantBWithSharedSlug,
      );
    });

    it('finds nothing for a slug the partner does not have', async () => {
      expect(await findInScope(partnerA, 'no-such-slug')).toBeNull();
    });
  });

  it("stores the scope's partner on a restaurant created in that scope", async () => {
    const created = await scopeContext.runWithScope(
      { partnerId: partnerB },
      () =>
        prisma.client.restaurant.create({
          data: {
            partnerId: partnerA, // the scope must win over what the caller passes
            companyId: companyB,
            name: 'Created In Scope',
            slug: `created-${restaurantB1}`,
            ...testRestaurantSettings,
          },
          select: { id: true },
        }),
    );

    const stored = await owner.restaurant.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(stored.partnerId).toBe(partnerB);
  });
});
