import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { RbacModule } from '../../../src/rbac/rbac.module';
import { RbacService } from '../../../src/rbac/rbac.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  findRoleId,
  removeTestIdentities,
  removeTestPartner,
} from '../../support/test-data';

describe('RbacService — access at a restaurant, and the company to sign in to', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let scopeContext: ScopeContextService;
  let rbacService: RbacService;

  // Partner P: company A with restaurants A1 and A2, company B with B1.
  // Partner Q: company C with C1.
  let partnerP: string;
  let partnerQ: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let restaurantB1: string;
  let companyA: string;
  // Anna owns company A; Boris cooks at A1; Vera owns company B; Gleb owns company C.
  let anna: string;
  let boris: string;
  let vera: string;
  let gleb: string;

  const createIdentity = async (name: string) =>
    (
      await owner.identity.create({
        data: {
          email: `${name}-${partnerP}@example.com`,
          passwordHash: 'hash',
        },
        select: { id: true },
      })
    ).id;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(RbacModule);
    await testingModule.init();
    scopeContext = testingModule.get(ScopeContextService);
    rbacService = testingModule.get(RbacService);

    ({ partnerId: partnerP } = await createTestPartner(owner));
    ({ partnerId: partnerQ } = await createTestPartner(owner));
    ({ companyId: companyA } = await createTestCompany(owner, partnerP));
    ({ restaurantId: restaurantA1 } = await createTestRestaurant(
      owner,
      partnerP,
      companyA,
    ));
    ({ restaurantId: restaurantA2 } = await createTestRestaurant(
      owner,
      partnerP,
      companyA,
    ));
    const { restaurantId: b1, companyId: companyB } =
      await createTestRestaurant(owner, partnerP);
    restaurantB1 = b1;
    const { companyId: companyC } = await createTestRestaurant(owner, partnerQ);
    const ownerRoleId = await findRoleId(owner, 'owner');
    const cookRoleId = await findRoleId(owner, 'cook');

    [anna, boris, vera, gleb] = [
      await createIdentity('anna'),
      await createIdentity('boris'),
      await createIdentity('vera'),
      await createIdentity('gleb'),
    ];
    await owner.roleAssignment.createMany({
      data: [
        {
          partnerId: partnerP,
          companyId: companyA,
          restaurantId: null,
          identityId: anna,
          roleId: ownerRoleId,
        },
        {
          partnerId: partnerP,
          companyId: companyA,
          restaurantId: restaurantA1,
          identityId: boris,
          roleId: cookRoleId,
        },
        {
          partnerId: partnerP,
          companyId: companyB,
          restaurantId: null,
          identityId: vera,
          roleId: ownerRoleId,
        },
        {
          partnerId: partnerQ,
          companyId: companyC,
          restaurantId: null,
          identityId: gleb,
          roleId: ownerRoleId,
        },
      ],
    });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerP);
    await removeTestPartner(owner, partnerQ);
    await removeTestIdentities(owner, [anna, boris, vera, gleb]);
    await owner.$disconnect();
    await testingModule.close();
  });

  const hasAccessAt = (restaurantId: string, identityId: string) =>
    scopeContext.runWithScope({ partnerId: partnerP, restaurantId }, () =>
      rbacService.hasAccessHere(identityId),
    );

  describe('hasAccessHere', () => {
    // AC9
    it('lets in the Owner of the company at every restaurant of it', async () => {
      await expect(hasAccessAt(restaurantA1, anna)).resolves.toBe(true);
      await expect(hasAccessAt(restaurantA2, anna)).resolves.toBe(true);
    });

    it("lets in a restaurant's own staff there, and only there", async () => {
      await expect(hasAccessAt(restaurantA1, boris)).resolves.toBe(true);
      await expect(hasAccessAt(restaurantA2, boris)).resolves.toBe(false);
    });

    // AC9 — Vera's company-level row is visible at A1's address; the company check stops her
    it("keeps out another company's Owner under the same partner", async () => {
      await expect(hasAccessAt(restaurantA1, vera)).resolves.toBe(false);
      await expect(hasAccessAt(restaurantB1, vera)).resolves.toBe(true);
      await expect(hasAccessAt(restaurantB1, anna)).resolves.toBe(false);
    });

    it("keeps out another partner's people", async () => {
      await expect(hasAccessAt(restaurantA1, gleb)).resolves.toBe(false);
    });

    it('refuses to answer with no restaurant in scope', async () => {
      await expect(
        scopeContext.runWithScope({ partnerId: partnerP }, () =>
          rbacService.hasAccessHere(anna),
        ),
      ).rejects.toThrow('Access is checked only with a restaurant in scope');
    });
  });

  describe('findCompanyOfCompanyLevelAssignment', () => {
    const companyOf = (partnerId: string, identityId: string) =>
      scopeContext.runWithScope({ partnerId }, () =>
        rbacService.findCompanyOfCompanyLevelAssignment(identityId),
      );

    it('gives the company of a company-level assignment under the partner', async () => {
      await expect(companyOf(partnerP, anna)).resolves.toBe(companyA);
    });

    // AC3 — no company-level assignment, no sign-in on the partner's domain
    it('gives none for a restaurant-level assignment only', async () => {
      await expect(companyOf(partnerP, boris)).resolves.toBeNull();
    });

    it('gives none under another partner', async () => {
      await expect(companyOf(partnerQ, anna)).resolves.toBeNull();
      await expect(companyOf(partnerP, gleb)).resolves.toBeNull();
    });
  });
});
