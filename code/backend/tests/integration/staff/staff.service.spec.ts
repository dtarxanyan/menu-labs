import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { StaffModule } from '../../../src/staff/staff.module';
import { StaffService } from '../../../src/staff/staff.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('StaffService.createOwner, on the real database', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let scopeContext: ScopeContextService;
  let staffService: StaffService;
  let partnerId: string;
  let restaurantId: string;
  let otherRestaurantId: string;
  let identityId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(StaffModule);
    await testingModule.init();
    scopeContext = testingModule.get(ScopeContextService);
    staffService = testingModule.get(StaffService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
    ({ restaurantId: otherRestaurantId } = await createTestRestaurant(
      owner,
      partnerId,
    ));
  });

  beforeEach(async () => {
    ({ id: identityId } = await owner.identity.create({
      data: {
        email: `owner-${Date.now()}-${partnerId}@example.com`,
        passwordHash: 'hash',
      },
    }));
  });

  afterAll(async () => {
    // Also removes the identities of the partner's staff.
    await removeTestPartner(owner, partnerId);
    await owner.identity.deleteMany({
      where: { email: { endsWith: `-${partnerId}@example.com` } },
    });
    await owner.$disconnect();
    await testingModule.close();
  });

  // AC1
  it('makes the identity the Owner of the restaurant in scope', async () => {
    await scopeContext.runWithScope({ partnerId, restaurantId }, () =>
      staffService.createOwner(identityId),
    );

    await expect(
      owner.restaurantStaff.findMany({
        where: { identityId },
        select: { partnerId: true, restaurantId: true, role: true },
      }),
    ).resolves.toEqual([{ partnerId, restaurantId, role: 'owner' }]);
  });

  it('refuses without a restaurant in scope', async () => {
    await expect(
      scopeContext.runWithScope({ partnerId }, () =>
        staffService.createOwner(identityId),
      ),
    ).rejects.toThrow('A restaurant-owned table needs a restaurant in scope');
    await expect(
      owner.restaurantStaff.count({ where: { identityId } }),
    ).resolves.toBe(0);
  });

  it('refuses a second account for the same identity under the partner', async () => {
    await scopeContext.runWithScope({ partnerId, restaurantId }, () =>
      staffService.createOwner(identityId),
    );

    await expect(
      scopeContext.runWithScope(
        { partnerId, restaurantId: otherRestaurantId },
        () => staffService.createOwner(identityId),
      ),
    ).rejects.toThrow('Unique constraint');
  });
});
