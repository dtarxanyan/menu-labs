import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import {
  hasFullAdminAccess,
  hasFullCookAccess,
  hasFullOwnerAccess,
} from '../../../src/rbac/permissions';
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

describe('RbacService — permissions at a restaurant, and the company to sign in to', () => {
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
  // Anna owns company A; Boris cooks at A1; Vera owns company B; Gleb owns company C;
  // Dina is an admin of company A and also cooks at A1.
  let anna: string;
  let boris: string;
  let vera: string;
  let gleb: string;
  let dina: string;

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
    const adminRoleId = await findRoleId(owner, 'admin');

    [anna, boris, vera, gleb, dina] = [
      await createIdentity('anna'),
      await createIdentity('boris'),
      await createIdentity('vera'),
      await createIdentity('gleb'),
      await createIdentity('dina'),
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
        {
          partnerId: partnerP,
          companyId: companyA,
          restaurantId: null,
          identityId: dina,
          roleId: adminRoleId,
        },
        {
          partnerId: partnerP,
          companyId: companyA,
          restaurantId: restaurantA1,
          identityId: dina,
          roleId: cookRoleId,
        },
      ],
    });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerP);
    await removeTestPartner(owner, partnerQ);
    await removeTestIdentities(owner, [anna, boris, vera, gleb, dina]);
    await owner.$disconnect();
    await testingModule.close();
  });

  // The caller gives the restaurant's company, as the guard does (ADR-0027).
  const companyOfRestaurant = async (restaurantId: string) =>
    (await owner.restaurant.findUniqueOrThrow({ where: { id: restaurantId } }))
      .companyId;

  const permissionsAt = async (restaurantId: string, identityId: string) => {
    const companyId = await companyOfRestaurant(restaurantId);
    return [
      ...(
        await scopeContext.runWithScope(
          { partnerId: partnerP, restaurantId },
          () => rbacService.findPersonHere(identityId, companyId),
        )
      ).permissions,
    ].sort();
  };

  // AC4 — the 403 for a person with no role here rests on an empty set
  describe('findPersonHere', () => {
    it("gives the company's Owner the owner's permission at every restaurant of it", async () => {
      await expect(permissionsAt(restaurantA1, anna)).resolves.toEqual([
        hasFullOwnerAccess,
      ]);
      await expect(permissionsAt(restaurantA2, anna)).resolves.toEqual([
        hasFullOwnerAccess,
      ]);
    });

    it("gives a restaurant's own staff their permission there, and nothing elsewhere", async () => {
      await expect(permissionsAt(restaurantA1, boris)).resolves.toEqual([
        hasFullCookAccess,
      ]);
      await expect(permissionsAt(restaurantA2, boris)).resolves.toEqual([]);
    });

    it('joins the permissions of a company-level role and a restaurant-level one', async () => {
      await expect(permissionsAt(restaurantA1, dina)).resolves.toEqual(
        [hasFullAdminAccess, hasFullCookAccess].sort(),
      );
      await expect(permissionsAt(restaurantA2, dina)).resolves.toEqual([
        hasFullAdminAccess,
      ]);
    });

    // Vera's company-level row is visible at A1's address; the company check stops her
    it("gives another company's Owner under the same partner nothing", async () => {
      await expect(permissionsAt(restaurantA1, vera)).resolves.toEqual([]);
      await expect(permissionsAt(restaurantB1, vera)).resolves.toEqual([
        hasFullOwnerAccess,
      ]);
      await expect(permissionsAt(restaurantB1, anna)).resolves.toEqual([]);
    });

    it("gives another partner's people nothing", async () => {
      await expect(permissionsAt(restaurantA1, gleb)).resolves.toEqual([]);
    });

    it('keeps who the person is', async () => {
      await expect(
        scopeContext.runWithScope(
          { partnerId: partnerP, restaurantId: restaurantA1 },
          () => rbacService.findPersonHere(anna, companyA),
        ),
      ).resolves.toMatchObject({ identityId: anna });
    });

    it('refuses to answer with no restaurant in scope', async () => {
      await expect(
        scopeContext.runWithScope({ partnerId: partnerP }, () =>
          rbacService.findPersonHere(anna, companyA),
        ),
      ).rejects.toThrow('Permissions are read only with a restaurant in scope');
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
