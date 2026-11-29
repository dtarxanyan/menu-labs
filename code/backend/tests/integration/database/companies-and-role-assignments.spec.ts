import type { TestingModule } from '@nestjs/testing';
import { Client } from 'pg';
import { PrismaService } from '../../../src/database/prisma.service';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  findRoleId,
  removeTestIdentities,
  removeTestPartner,
  testRestaurantSettingsSql,
} from '../../support/test-data';

const sorted = (ids: string[]) => [...ids].sort();

describe('the companies, roles and role assignments tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;
  let testingModule: TestingModule;
  let prisma: PrismaService;
  let scopeContext: ScopeContextService;

  // Partner A: company A with restaurants A1 and A2. Partner B: company B with B1.
  let partnerA: string;
  let partnerB: string;
  let companyA: string;
  let companyB: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let restaurantB1: string;
  let ownerRoleId: string;
  let cookRoleId: string;
  // Assignments: company-level in A, one for A1, one for A2, one in partner B.
  let companyLevelAssignment: string;
  let restaurantA1Assignment: string;
  let restaurantA2Assignment: string;
  let partnerBAssignment: string;
  let identityIds: string[];

  const createIdentity = async (label: string) =>
    (
      await owner.identity.create({
        data: {
          email: `${label}-${partnerA}@example.com`,
          passwordHash: 'hash',
        },
        select: { id: true },
      })
    ).id;

  const createAssignment = async (assignment: {
    partnerId: string;
    companyId: string;
    restaurantId: string | null;
    identityId: string;
    roleId: string;
  }) =>
    (
      await owner.roleAssignment.create({
        data: assignment,
        select: { id: true },
      })
    ).id;

  beforeAll(async () => {
    ownerSql = new Client({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    });
    await ownerSql.connect();
    api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();
    testingModule = await createDatabaseTestingModule();
    await testingModule.init();
    prisma = testingModule.get(PrismaService);
    scopeContext = testingModule.get(ScopeContextService);

    ({ partnerId: partnerA } = await createTestPartner(owner));
    ({ partnerId: partnerB } = await createTestPartner(owner));
    ({ companyId: companyA } = await createTestCompany(owner, partnerA));
    ({ restaurantId: restaurantA1 } = await createTestRestaurant(
      owner,
      partnerA,
      companyA,
    ));
    ({ restaurantId: restaurantA2 } = await createTestRestaurant(
      owner,
      partnerA,
      companyA,
    ));
    ({ restaurantId: restaurantB1, companyId: companyB } =
      await createTestRestaurant(owner, partnerB));
    ownerRoleId = await findRoleId(owner, 'owner');
    cookRoleId = await findRoleId(owner, 'cook');

    identityIds = [
      await createIdentity('anna'),
      await createIdentity('boris'),
      await createIdentity('vera'),
      await createIdentity('gleb'),
    ];
    companyLevelAssignment = await createAssignment({
      partnerId: partnerA,
      companyId: companyA,
      restaurantId: null,
      identityId: identityIds[0],
      roleId: ownerRoleId,
    });
    restaurantA1Assignment = await createAssignment({
      partnerId: partnerA,
      companyId: companyA,
      restaurantId: restaurantA1,
      identityId: identityIds[1],
      roleId: cookRoleId,
    });
    restaurantA2Assignment = await createAssignment({
      partnerId: partnerA,
      companyId: companyA,
      restaurantId: restaurantA2,
      identityId: identityIds[2],
      roleId: cookRoleId,
    });
    partnerBAssignment = await createAssignment({
      partnerId: partnerB,
      companyId: companyB,
      restaurantId: restaurantB1,
      identityId: identityIds[3],
      roleId: cookRoleId,
    });
  });

  afterAll(async () => {
    // Also removes the identities that hold a role there.
    await removeTestPartner(owner, partnerA);
    await removeTestPartner(owner, partnerB);
    await removeTestIdentities(owner, identityIds);
    await owner.$disconnect();
    await ownerSql.end();
    await api.end();
    await testingModule.close();
  });

  // Runs `statement` as the API's role — plain SQL, so only the database's policy
  // decides — inside a transaction with the given context, and undoes it.
  async function asApiWithContext<Row extends object>(
    context: { partnerId?: string; restaurantId?: string },
    statement: string,
  ): Promise<Row[]> {
    await api.query('begin');
    try {
      await api.query(
        "select set_config('app.current_partner_id', $1, true), set_config('app.current_restaurant_id', $2, true)",
        [context.partnerId ?? '', context.restaurantId ?? ''],
      );
      return (await api.query<Row>(statement)).rows;
    } finally {
      await api.query('rollback');
    }
  }

  const assignmentIdsSeenByPolicy = async (context: {
    partnerId?: string;
    restaurantId?: string;
  }) =>
    sorted(
      (
        await asApiWithContext<{ id: string }>(
          context,
          'select id from role_assignments',
        )
      ).map((row) => row.id),
    );

  const assignmentIdsSeenByApplication = async (scope: {
    partnerId: string;
    restaurantId?: string;
  }) =>
    sorted(
      (
        await scopeContext.runWithScope(scope, () =>
          prisma.client.roleAssignment.findMany({ select: { id: true } }),
        )
      ).map((row) => row.id),
    );

  it('hold the four staff roles and the guest role, created by the migrations', async () => {
    const roles = await owner.role.findMany({ select: { name: true } });

    expect(roles.map((role) => role.name).sort()).toEqual([
      'accountant',
      'admin',
      'cook',
      'guest',
      'owner',
    ]);
  });

  it('put Row-Level Security on companies and role assignments, none on roles', async () => {
    const { rows } = await ownerSql.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      "select relname, relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = any($1) order by relname",
      [['companies', 'role_assignments', 'roles']],
    );

    expect(rows).toEqual([
      { relname: 'companies', relrowsecurity: true, relforcerowsecurity: true },
      {
        relname: 'role_assignments',
        relrowsecurity: true,
        relforcerowsecurity: true,
      },
      { relname: 'roles', relrowsecurity: false, relforcerowsecurity: false },
    ]);
  });

  it('give the API role SELECT and INSERT on companies and role assignments, only SELECT on roles', async () => {
    const { rows } = await ownerSql.query<{
      table_name: string;
      privilege_type: string;
    }>(
      "select table_name, privilege_type from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) order by table_name, privilege_type",
      [['companies', 'role_assignments', 'roles']],
    );

    expect(rows).toEqual([
      { table_name: 'companies', privilege_type: 'INSERT' },
      { table_name: 'companies', privilege_type: 'SELECT' },
      { table_name: 'role_assignments', privilege_type: 'INSERT' },
      { table_name: 'role_assignments', privilege_type: 'SELECT' },
      { table_name: 'roles', privilege_type: 'SELECT' },
    ]);
  });

  it("show the API only its partner's companies", async () => {
    await expect(
      asApiWithContext<{ id: string }>(
        { partnerId: partnerA },
        'select id from companies',
      ),
    ).resolves.toEqual([{ id: companyA }]);
    await expect(
      asApiWithContext({}, 'select id from companies'),
    ).resolves.toEqual([]);
  });

  describe('which role assignments the API sees', () => {
    // AC3
    it('at a restaurant: the company-level ones and its own — by the policy alone', async () => {
      await expect(
        assignmentIdsSeenByPolicy({
          partnerId: partnerA,
          restaurantId: restaurantA1,
        }),
      ).resolves.toEqual(
        sorted([companyLevelAssignment, restaurantA1Assignment]),
      );
    });

    // AC3
    it("on the partner's domain: all of the partner's — by the policy alone", async () => {
      await expect(
        assignmentIdsSeenByPolicy({ partnerId: partnerA }),
      ).resolves.toEqual(
        sorted([
          companyLevelAssignment,
          restaurantA1Assignment,
          restaurantA2Assignment,
        ]),
      );
    });

    // AC3
    it("never another partner's, and none with no context — by the policy alone", async () => {
      await expect(
        assignmentIdsSeenByPolicy({ partnerId: partnerB }),
      ).resolves.toEqual([partnerBAssignment]);
      await expect(assignmentIdsSeenByPolicy({})).resolves.toEqual([]);
    });

    // AC3
    it('the same three ways through the application', async () => {
      await expect(
        assignmentIdsSeenByApplication({
          partnerId: partnerA,
          restaurantId: restaurantA1,
        }),
      ).resolves.toEqual(
        sorted([companyLevelAssignment, restaurantA1Assignment]),
      );
      await expect(
        assignmentIdsSeenByApplication({ partnerId: partnerA }),
      ).resolves.toEqual(
        sorted([
          companyLevelAssignment,
          restaurantA1Assignment,
          restaurantA2Assignment,
        ]),
      );
      await expect(
        assignmentIdsSeenByApplication({ partnerId: partnerB }),
      ).resolves.toEqual([partnerBAssignment]);
    });
  });

  it("refuse the API, at a restaurant's address, an assignment for another restaurant", async () => {
    await expect(
      asApiWithContext(
        { partnerId: partnerA, restaurantId: restaurantA1 },
        `insert into role_assignments (company_id, restaurant_id, identity_id, role_id) values ('${companyA}', '${restaurantA2}', '${identityIds[0]}', '${cookRoleId}')`,
      ),
    ).rejects.toThrow('row-level security');
  });

  it('refuse the API any write to roles', async () => {
    await expect(
      asApiWithContext({}, "insert into roles (name) values ('waiter')"),
    ).rejects.toThrow('permission denied');
  });

  // AC4
  it('store two assignments of one identity under one partner', async () => {
    const annaAtA1 = await createAssignment({
      partnerId: partnerA,
      companyId: companyA,
      restaurantId: restaurantA1,
      identityId: identityIds[0],
      roleId: cookRoleId,
    });

    await expect(
      owner.roleAssignment.count({
        where: { partnerId: partnerA, identityId: identityIds[0] },
      }),
    ).resolves.toBe(2);
    await owner.roleAssignment.delete({ where: { id: annaAtA1 } });
  });

  it('refuse an exact repeat, at company level too', async () => {
    await expect(
      createAssignment({
        partnerId: partnerA,
        companyId: companyA,
        restaurantId: null,
        identityId: identityIds[0],
        roleId: ownerRoleId,
      }),
    ).rejects.toThrow('Unique constraint');
    await expect(
      createAssignment({
        partnerId: partnerA,
        companyId: companyA,
        restaurantId: restaurantA1,
        identityId: identityIds[1],
        roleId: cookRoleId,
      }),
    ).rejects.toThrow('Unique constraint');
  });

  describe('keep links inside one partner and one company', () => {
    it("refuse a restaurant in another partner's company", async () => {
      await expect(
        ownerSql.query(
          `insert into restaurants (partner_id, company_id, name, slug, ${testRestaurantSettingsSql.columns}) values ('${partnerA}', '${companyB}', 'Crossed', 'crossed', ${testRestaurantSettingsSql.values})`,
        ),
      ).rejects.toThrow('restaurants_company_id_partner_id_fkey');
    });

    it("refuse an assignment in another partner's company", async () => {
      await expect(
        ownerSql.query(
          `insert into role_assignments (partner_id, company_id, identity_id, role_id) values ('${partnerA}', '${companyB}', '${identityIds[0]}', '${cookRoleId}')`,
        ),
      ).rejects.toThrow('role_assignments_company_id_partner_id_fkey');
    });

    // ML-0011 review: the database refuses to carry its restaurants along (ADR-0010)
    it('refuse moving a company to another partner, rather than moving its restaurants with it', async () => {
      await expect(
        ownerSql.query(
          `update companies set partner_id = '${partnerB}' where id = '${companyA}'`,
        ),
      ).rejects.toThrow('restaurants_company_id_partner_id_fkey');
    });

    it('refuse moving a restaurant to another company while it has assignments there', async () => {
      const { companyId: otherCompanyA } = await createTestCompany(
        owner,
        partnerA,
      );

      await expect(
        ownerSql.query(
          `update restaurants set company_id = '${otherCompanyA}' where id = '${restaurantA1}'`,
        ),
      ).rejects.toThrow('role_assignments_restaurant_id_company_id_fkey');
    });

    it("refuse an assignment for another company's restaurant", async () => {
      const { companyId: otherCompanyA } = await createTestCompany(
        owner,
        partnerA,
      );

      await expect(
        ownerSql.query(
          `insert into role_assignments (partner_id, company_id, restaurant_id, identity_id, role_id) values ('${partnerA}', '${otherCompanyA}', '${restaurantA1}', '${identityIds[0]}', '${cookRoleId}')`,
        ),
      ).rejects.toThrow('role_assignments_restaurant_id_company_id_fkey');
    });
  });
});
