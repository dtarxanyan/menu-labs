import type { TestingModule } from '@nestjs/testing';
import { Client } from 'pg';
import { PrismaService } from '../../../src/database/prisma.service';
import { MissingScopeError } from '../../../src/database/scope.extension';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('the scoping extension, on the real database', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let prisma: PrismaService;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule();
    await testingModule.init();
    prisma = testingModule.get(PrismaService);
    scopeContext = testingModule.get(ScopeContextService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // AC6
  it('lets the API role read no restaurant at all when no partner is set', async () => {
    const ownerCount = await owner.restaurant.count({
      where: { id: restaurantId },
    });
    expect(ownerCount).toBe(1); // the row exists — the policy is what hides it

    const api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();
    try {
      const { rows } = await api.query('select id from restaurants');
      expect(rows).toEqual([]);
    } finally {
      await api.end();
    }
  });

  it('throws, rather than returning nothing, when application code reads with no scope', async () => {
    await expect(prisma.client.restaurant.findMany()).rejects.toThrow(
      MissingScopeError,
    );
  });

  it('returns the restaurant to its own partner, through the policy as well as the filter', async () => {
    const restaurants = await scopeContext.runWithScope({ partnerId }, () =>
      prisma.client.restaurant.findMany({ select: { id: true } }),
    );

    expect(restaurants).toEqual([{ id: restaurantId }]);
  });

  it('reads the platform-level domain lookup with no scope', async () => {
    await expect(prisma.client.domain.findMany()).resolves.toBeDefined();
  });
});
