import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { RbacModule } from '../../../src/rbac/rbac.module';
import { RbacService } from '../../../src/rbac/rbac.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('RbacService.assignCompanyOwner, on the real database', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let scopeContext: ScopeContextService;
  let rbacService: RbacService;
  let partnerId: string;
  let companyId: string;
  let restaurantId: string;
  let identityId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(RbacModule);
    await testingModule.init();
    scopeContext = testingModule.get(ScopeContextService);
    rbacService = testingModule.get(RbacService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId, companyId } = await createTestRestaurant(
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
    // Also removes the identities that hold a role there.
    await removeTestPartner(owner, partnerId);
    await owner.identity.deleteMany({
      where: { email: { endsWith: `-${partnerId}@example.com` } },
    });
    await owner.$disconnect();
    await testingModule.close();
  });

  const assignmentsOf = (assignedIdentityId: string) =>
    owner.roleAssignment.findMany({
      where: { identityId: assignedIdentityId },
      select: {
        partnerId: true,
        companyId: true,
        restaurantId: true,
        role: { select: { name: true } },
      },
    });

  // AC1
  it("makes the identity the company's Owner, at company level", async () => {
    await scopeContext.runWithScope({ partnerId }, () =>
      rbacService.assignCompanyOwner(identityId, companyId),
    );

    await expect(assignmentsOf(identityId)).resolves.toEqual([
      { partnerId, companyId, restaurantId: null, role: { name: 'owner' } },
    ]);
  });

  it("stays at company level even with a restaurant in scope — never the scope's restaurant", async () => {
    await scopeContext.runWithScope({ partnerId, restaurantId }, () =>
      rbacService.assignCompanyOwner(identityId, companyId),
    );

    await expect(assignmentsOf(identityId)).resolves.toEqual([
      { partnerId, companyId, restaurantId: null, role: { name: 'owner' } },
    ]);
  });

  it('refuses with no partner in scope', async () => {
    await expect(
      rbacService.assignCompanyOwner(identityId, companyId),
    ).rejects.toThrow('needs a scope');
    await expect(assignmentsOf(identityId)).resolves.toEqual([]);
  });
});
