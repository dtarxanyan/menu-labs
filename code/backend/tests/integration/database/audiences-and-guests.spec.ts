import { randomUUID } from 'node:crypto';
import type { TestingModule } from '@nestjs/testing';
import { Client } from 'pg';
import { PrismaService } from '../../../src/database/prisma.service';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  findRoleId,
  removeTestIdentities,
  removeTestPartner,
} from '../../support/test-data';

const sorted = (ids: string[]) => [...ids].sort();

describe('the audiences of identities and roles, and the guests table (ML-0026)', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;
  let testingModule: TestingModule;
  let prisma: PrismaService;
  let scopeContext: ScopeContextService;

  let partnerA: string;
  let partnerB: string;
  let companyA: string;
  let restaurantA: string;
  let ownerRoleId: string;
  let guestRoleId: string;
  let staffIdentity: string;
  let guestA: { id: string; identityId: string };
  let guestB: { id: string; identityId: string };
  const identityIds: string[] = [];

  const createStaffIdentity = async (label: string) => {
    const { id } = await owner.identity.create({
      data: {
        email: `${label}-${randomUUID()}@example.com`,
        passwordHash: 'hash',
      },
      select: { id: true },
    });
    identityIds.push(id);
    return id;
  };

  const createGuest = async (partnerId: string) => {
    const identity = await owner.identity.create({
      data: { audience: 'public' },
      select: { id: true },
    });
    identityIds.push(identity.id);
    const guest = await owner.guest.create({
      data: {
        partnerId,
        identityId: identity.id,
        secretHash: randomUUID(),
      },
      select: { id: true, identityId: true },
    });
    return guest;
  };

  async function asApiWithContext<Row extends object>(
    context: { partnerId?: string },
    statement: string,
    values: unknown[] = [],
  ): Promise<Row[]> {
    await api.query('begin');
    try {
      await api.query(
        "select set_config('app.current_partner_id', $1, true), set_config('app.current_restaurant_id', '', true)",
        [context.partnerId ?? ''],
      );
      return (await api.query<Row>(statement, values)).rows;
    } finally {
      await api.query('rollback');
    }
  }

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
    ({ restaurantId: restaurantA, companyId: companyA } =
      await createTestRestaurant(owner, partnerA));
    ownerRoleId = await findRoleId(owner, 'owner');
    guestRoleId = await findRoleId(owner, 'guest');
    staffIdentity = await createStaffIdentity('staff');
    guestA = await createGuest(partnerA);
    guestB = await createGuest(partnerB);
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerA);
    await removeTestPartner(owner, partnerB);
    await removeTestIdentities(owner, identityIds);
    await owner.$disconnect();
    await ownerSql.end();
    await api.end();
    await testingModule.close();
  });

  describe('an identity', () => {
    // AC1
    it.each([
      [
        'a staff identity with no email',
        `insert into identities (audience, password_hash) values ('staff', 'hash')`,
      ],
      [
        'a staff identity with no password',
        `insert into identities (audience, email) values ('staff', 'no-password@example.com')`,
      ],
      [
        'an identity written with no audience and no email',
        `insert into identities (password_hash) values ('hash')`,
      ],
      [
        'a guest identity with an email',
        `insert into identities (audience, email) values ('public', 'guest@example.com')`,
      ],
      [
        'a guest identity with a password',
        `insert into identities (audience, password_hash) values ('public', 'hash')`,
      ],
      [
        'a client identity, not defined yet',
        `insert into identities (audience, email, password_hash) values ('client', 'client@example.com', 'hash')`,
      ],
    ])('refuses %s', async (_label, statement) => {
      await expect(ownerSql.query(statement)).rejects.toThrow(
        'identities_sign_in_by_audience',
      );
    });

    // AC1
    it('takes a staff identity with an email and a password, and a guest identity with neither', async () => {
      const staff = await owner.identity.findUniqueOrThrow({
        where: { id: staffIdentity },
        select: { audience: true },
      });
      const guest = await owner.identity.findUniqueOrThrow({
        where: { id: guestA.identityId },
        select: { audience: true, email: true, passwordHash: true },
      });

      expect(staff.audience).toBe('staff');
      expect(guest).toEqual({
        audience: 'public',
        email: null,
        passwordHash: null,
      });
    });

    // AC2
    it('cannot have its audience changed by the API', async () => {
      await expect(
        asApiWithContext(
          {},
          `update identities set audience = 'public', email = null, password_hash = null where id = $1`,
          [staffIdentity],
        ),
      ).rejects.toThrow('permission denied');
    });

    // AC2
    it('cannot have its audience changed, even by the owner, once a guest row or an assignment points at it', async () => {
      await owner.roleAssignment.create({
        data: {
          partnerId: partnerA,
          companyId: companyA,
          restaurantId: restaurantA,
          identityId: staffIdentity,
          roleId: ownerRoleId,
        },
      });

      await expect(
        ownerSql.query(
          `update identities set audience = 'public', email = null, password_hash = null where id = $1`,
          [staffIdentity],
        ),
      ).rejects.toThrow('role_assignments_identity_id_identity_audience_fkey');
      await expect(
        ownerSql.query(
          `update identities set audience = 'staff', email = 'became-staff@example.com', password_hash = 'hash' where id = $1`,
          [guestA.identityId],
        ),
      ).rejects.toThrow('guests_identity_id_identity_audience_fkey');
    });
  });

  describe('a role assignment', () => {
    // AC3
    it('is refused for a guest identity, whatever the role', async () => {
      await expect(
        owner.roleAssignment.create({
          data: {
            partnerId: partnerA,
            companyId: companyA,
            restaurantId: restaurantA,
            identityId: guestA.identityId,
            roleId: ownerRoleId,
          },
        }),
      ).rejects.toThrow('role_assignments_identity_id_identity_audience_fkey');
      await expect(
        ownerSql.query(
          `insert into role_assignments (partner_id, company_id, restaurant_id, identity_id, role_id, identity_audience)
           values ($1, $2, $3, $4, $5, 'public')`,
          [partnerA, companyA, restaurantA, guestA.identityId, ownerRoleId],
        ),
      ).rejects.toThrow('role_assignments_staff_only');
    });

    // AC3
    it('refuses the guest role for a staff identity', async () => {
      await expect(
        ownerSql.query(
          `insert into role_assignments (partner_id, company_id, restaurant_id, identity_id, role_id)
           values ($1, $2, $3, $4, $5)`,
          [partnerA, companyA, restaurantA, staffIdentity, guestRoleId],
        ),
      ).rejects.toThrow('role_assignments_role_id_role_audience_fkey');
      await expect(
        ownerSql.query(
          `insert into role_assignments (partner_id, company_id, restaurant_id, identity_id, role_id, role_audience)
           values ($1, $2, $3, $4, $5, 'public')`,
          [partnerA, companyA, restaurantA, staffIdentity, guestRoleId],
        ),
      ).rejects.toThrow('role_assignments_staff_only');
    });
  });

  describe('after the migrations', () => {
    // AC4
    it('has only staff identities apart from guests', async () => {
      const guestIdentityIds = (
        await owner.guest.findMany({ select: { identityId: true } })
      ).map((guest) => guest.identityId);
      const others = await owner.identity.findMany({
        where: { id: { notIn: guestIdentityIds } },
        select: { audience: true },
        distinct: ['audience'],
      });

      expect(others.map((identity) => identity.audience)).toEqual(['staff']);
    });

    // AC4
    it('has the four staff roles and the guest role, each with its audience', async () => {
      const roles = await owner.role.findMany({
        select: { name: true, audience: true },
        orderBy: { name: 'asc' },
      });

      expect(roles).toEqual([
        { name: 'accountant', audience: 'staff' },
        { name: 'admin', audience: 'staff' },
        { name: 'cook', audience: 'staff' },
        { name: 'guest', audience: 'public' },
        { name: 'owner', audience: 'staff' },
      ]);
    });
  });

  describe('a guest', () => {
    // ML-0028
    it('cannot have a current table of another partner', async () => {
      const { restaurantId: restaurantOfB } = await createTestRestaurant(
        owner,
        partnerB,
      );
      const tableOfB = await owner.spot.create({
        data: {
          partnerId: partnerB,
          restaurantId: restaurantOfB,
          number: 1,
          code: 'abc234',
        },
      });

      await expect(
        ownerSql.query(`update guests set current_spot_id = $1 where id = $2`, [
          tableOfB.id,
          guestA.id,
        ]),
      ).rejects.toThrow('guests_current_spot_id_partner_id_fkey');
    });

    // ML-0028 — the scan makes guests and moves their current table, as the API's role.
    it('is made and changed by the API, in its own partner', async () => {
      const made = await asApiWithContext<{ id: string }>(
        { partnerId: partnerA },
        `with identity as (insert into identities (audience) values ('public') returning id)
         insert into guests (identity_id, secret_hash) select id, 'a-new-hash' from identity returning id`,
      );
      const changed = await asApiWithContext<{ id: string }>(
        { partnerId: partnerA },
        `update guests set current_spot_id = null where id = $1 returning id`,
        [guestA.id],
      );

      expect(made).toHaveLength(1);
      expect(changed).toEqual([{ id: guestA.id }]);
    });

    it('is refused with a staff identity', async () => {
      await expect(
        ownerSql.query(
          `insert into guests (partner_id, identity_id, identity_audience, secret_hash) values ($1, $2, 'staff', 'another-secret')`,
          [partnerA, staffIdentity],
        ),
      ).rejects.toThrow('guests_public_identity_only');
    });

    // AC6
    it('is seen only by its own partner, through the database’s policy', async () => {
      const seenByA = await asApiWithContext<{ id: string }>(
        { partnerId: partnerA },
        'select id from guests',
      );
      const seenWithNoPartner = await asApiWithContext<{ id: string }>(
        {},
        'select id from guests',
      );

      expect(sorted(seenByA.map((row) => row.id))).toEqual([guestA.id]);
      expect(seenWithNoPartner).toEqual([]);
    });

    // AC6
    it('is seen only by its own partner, through the application', async () => {
      const seenByB = await scopeContext.runWithScope(
        { partnerId: partnerB },
        () => prisma.client.guest.findMany({ select: { id: true } }),
      );

      expect(seenByB.map((row) => row.id)).toEqual([guestB.id]);
    });
  });
});
