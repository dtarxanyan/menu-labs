import type { TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../../src/database/prisma.service';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { MissingScopeError } from '../../../src/database/scope.extension';
import { TransactionService } from '../../../src/database/transaction.service';
import { Prisma } from '../../../src/generated/prisma/client';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('PrismaService.executeScopedRaw, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let prisma: PrismaService;
  let scopeContext: ScopeContextService;
  let transaction: TransactionService;
  let partnerId: string;
  let restaurantA: string;
  let restaurantB: string;

  // Deliberately names only the partner: the restaurant is left to the table's policy,
  // which sees the scope only when the method hands it over.
  const publishBarInPartner = (scope: { partnerId: string }) => Prisma.sql`
    UPDATE menus SET published = true
    WHERE slug = 'bar' AND partner_id = ${scope.partnerId}::uuid`;

  const publishedBars = () =>
    owner.menu.findMany({
      where: { partnerId, slug: 'bar' },
      select: { restaurantId: true, published: true },
      orderBy: { restaurantId: 'asc' },
    });

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule();
    await testingModule.init();
    prisma = testingModule.get(PrismaService);
    scopeContext = testingModule.get(ScopeContextService);
    transaction = testingModule.get(TransactionService);
    ({ partnerId } = await createTestPartner(owner));
    const { companyId } = await createTestCompany(owner, partnerId);
    ({ restaurantId: restaurantA } = await createTestRestaurant(
      owner,
      partnerId,
      companyId,
    ));
    ({ restaurantId: restaurantB } = await createTestRestaurant(
      owner,
      partnerId,
      companyId,
    ));
    for (const restaurantId of [restaurantA, restaurantB]) {
      await owner.menu.create({
        data: {
          partnerId,
          restaurantId,
          slug: 'bar',
          published: false,
          sortOrder: 1,
        },
      });
    }
  });

  afterEach(async () => {
    await owner.menu.updateMany({
      where: { partnerId },
      data: { published: false },
    });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  it('refuses to run with no scope', () => {
    expect(() => prisma.executeScopedRaw(publishBarInPartner)).toThrow(
      MissingScopeError,
    );
  });

  it('changes only the rows of the restaurant in scope, and says how many', async () => {
    const changed = await scopeContext.runWithScope(
      { partnerId, restaurantId: restaurantA },
      () => prisma.executeScopedRaw(publishBarInPartner),
    );

    expect(changed).toBe(1);
    await expect(publishedBars()).resolves.toEqual(
      [
        { restaurantId: restaurantA, published: true },
        { restaurantId: restaurantB, published: false },
      ].sort((first, second) =>
        first.restaurantId.localeCompare(second.restaurantId),
      ),
    );
  });

  it('joins an open unit of work, and is undone with it', async () => {
    await expect(
      scopeContext.runWithScope({ partnerId, restaurantId: restaurantA }, () =>
        transaction.run(async () => {
          await prisma.executeScopedRaw(publishBarInPartner);
          throw new Error('undo');
        }),
      ),
    ).rejects.toThrow('undo');

    await expect(publishedBars()).resolves.toEqual(
      expect.arrayContaining([{ restaurantId: restaurantA, published: false }]),
    );
  });

  // Why the method exists: raw SQL passes the scope extension by, so without it the
  // policy sees no scope and the statement silently changes nothing.
  it('is needed: the same statement run bare changes nothing', async () => {
    const changed = await prisma.client.$executeRaw(
      publishBarInPartner({ partnerId }),
    );

    expect(changed).toBe(0);
  });
});
