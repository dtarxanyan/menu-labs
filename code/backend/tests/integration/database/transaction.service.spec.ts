import type { TestingModule } from '@nestjs/testing';
import type { Prisma } from '../../../src/generated/prisma/client';
import { PrismaService } from '../../../src/database/prisma.service';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { TransactionService } from '../../../src/database/transaction.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  removeTestPartner,
  testRestaurantSettings,
} from '../../support/test-data';

class StopHere extends Error {}

describe('TransactionService, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let prisma: PrismaService;
  let scopeContext: ScopeContextService;
  let transaction: TransactionService;
  let partnerId: string;
  let otherPartnerId: string;
  let companyId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule();
    await testingModule.init();
    prisma = testingModule.get(PrismaService);
    scopeContext = testingModule.get(ScopeContextService);
    transaction = testingModule.get(TransactionService);
    ({ partnerId } = await createTestPartner(owner));
    ({ partnerId: otherPartnerId } = await createTestPartner(owner));
    ({ companyId } = await createTestCompany(owner, partnerId));
  });

  afterEach(async () => {
    await owner.restaurant.deleteMany({
      where: { partnerId: { in: [partnerId, otherPartnerId] } },
    });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await removeTestPartner(owner, otherPartnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // Prisma's types ask for the partner; the scoping extension sets it from the scope.
  // Every call is in `partnerId`'s scope, so its company fits.
  const createRestaurant = (slug: string) =>
    prisma.client.restaurant.create({
      data: {
        name: slug,
        slug,
        companyId,
        ...testRestaurantSettings,
      } as Prisma.RestaurantUncheckedCreateInput,
      select: { id: true },
    });

  const ownerSeesSlugs = async (): Promise<string[]> =>
    (
      await owner.restaurant.findMany({
        where: { partnerId: { in: [partnerId, otherPartnerId] } },
        select: { slug: true },
        orderBy: { slug: 'asc' },
      })
    ).map((restaurant) => restaurant.slug);

  // AC5
  it('keeps every write when the work succeeds', async () => {
    await scopeContext.runWithScope({ partnerId }, () =>
      transaction.run(async () => {
        await createRestaurant('first');
        await createRestaurant('second');
      }),
    );

    await expect(ownerSeesSlugs()).resolves.toEqual(['first', 'second']);
  });

  // AC5
  it('keeps nothing when the work fails after a write', async () => {
    await expect(
      scopeContext.runWithScope({ partnerId }, () =>
        transaction.run(async () => {
          await createRestaurant('written-then-undone');
          throw new StopHere();
        }),
      ),
    ).rejects.toThrow(StopHere);

    await expect(ownerSeesSlugs()).resolves.toEqual([]);
  });

  it('runs the scoped statements inside the transaction, not beside it', async () => {
    await scopeContext.runWithScope({ partnerId }, () =>
      transaction.run(async () => {
        const { id } = await createRestaurant('not-yet-committed');

        // Another connection does not see it until the transaction ends …
        await expect(ownerSeesSlugs()).resolves.toEqual([]);
        // … but a statement inside it does, through the filter and the policy.
        const seen = await scopeContext.runWithScope(
          { partnerId, restaurantId: id },
          () => prisma.client.restaurant.findMany({ select: { id: true } }),
        );
        expect(seen).toEqual([{ id }]);
      }),
    );
  });

  it('lets the scope change between statements of one unit of work', async () => {
    const seenByOtherPartner = await transaction.run(async () => {
      await scopeContext.runWithScope({ partnerId }, () =>
        createRestaurant('first-partners'),
      );
      return scopeContext.runWithScope({ partnerId: otherPartnerId }, () =>
        prisma.client.restaurant.findMany({ select: { slug: true } }),
      );
    });

    expect(seenByOtherPartner).toEqual([]);
    await expect(ownerSeesSlugs()).resolves.toEqual(['first-partners']);
  });

  it('hands each statement its own scope for Row-Level Security', async () => {
    const restaurantSettings = await transaction.run(async () => {
      const { id } = await scopeContext.runWithScope({ partnerId }, () =>
        createRestaurant('scoped'),
      );
      const settingAfter = async () =>
        (
          await prisma.client.$queryRaw<{ setting: string }[]>`
            SELECT current_setting('app.current_restaurant_id', true) AS setting`
        )[0].setting;

      await scopeContext.runWithScope({ partnerId, restaurantId: id }, () =>
        prisma.client.restaurant.findMany(),
      );
      const withRestaurant = await settingAfter();
      await scopeContext.runWithScope({ partnerId }, () =>
        prisma.client.restaurant.findMany(),
      );
      const withoutRestaurant = await settingAfter();
      return { id, withRestaurant, withoutRestaurant };
    });

    expect(restaurantSettings.withRestaurant).toBe(restaurantSettings.id);
    expect(restaurantSettings.withoutRestaurant).toBe('');
  });

  it('joins an open unit of work instead of starting its own', async () => {
    await expect(
      scopeContext.runWithScope({ partnerId }, () =>
        transaction.run(async () => {
          await transaction.run(() => createRestaurant('inner'));
          throw new StopHere();
        }),
      ),
    ).rejects.toThrow(StopHere);

    await expect(ownerSeesSlugs()).resolves.toEqual([]);
  });

  it('leaves statements outside a unit of work on their own, as before', async () => {
    await expect(
      scopeContext.runWithScope({ partnerId }, async () => {
        await createRestaurant('on-its-own');
        throw new StopHere();
      }),
    ).rejects.toThrow(StopHere);

    await expect(ownerSeesSlugs()).resolves.toEqual(['on-its-own']);
  });
});
