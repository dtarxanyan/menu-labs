import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  findRoleId,
  removeTestIdentities,
  removeTestPartner,
  testRestaurantSettingsSql,
} from '../../support/test-data';

// The owner columns default to the context, so a write that leaves them out takes the
// partner and restaurant in context — and none at all without one (ML-0006).
describe('the owner columns default to the context', () => {
  const owner = createOwnerPrisma();
  let api: Client;
  let partnerId: string;
  let restaurantId: string;
  let companyId: string;
  let identityId: string;
  let ownerRoleId: string;

  beforeAll(async () => {
    api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId, companyId } = await createTestRestaurant(
      owner,
      partnerId,
    ));
    ownerRoleId = await findRoleId(owner, 'owner');
    ({ id: identityId } = await owner.identity.create({
      data: {
        email: `defaults-${partnerId}@example.com`,
        passwordHash: 'hash',
      },
    }));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    // Already gone when it holds a role there; not when that test failed.
    await removeTestIdentities(owner, [identityId]);
    await owner.$disconnect();
    await api.end();
  });

  // Runs `statement` as the API's role, in a transaction with the given context, and
  // keeps what it wrote.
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
      const { rows } = await api.query<Row>(statement);
      await api.query('commit');
      return rows;
    } catch (error) {
      await api.query('rollback');
      throw error;
    }
  }

  it("fills a restaurant's partner from the context", async () => {
    const [restaurant] = await asApiWithContext<{ partner_id: string }>(
      { partnerId },
      `insert into restaurants (name, slug, company_id, ${testRestaurantSettingsSql.columns}) values ('Defaulted', 'defaulted', '${companyId}', ${testRestaurantSettingsSql.values}) returning partner_id`,
    );

    expect(restaurant.partner_id).toBe(partnerId);
  });

  it("fills a company's partner from the context", async () => {
    const [company] = await asApiWithContext<{ partner_id: string }>(
      { partnerId },
      "insert into companies (name) values ('Defaulted') returning partner_id",
    );

    expect(company.partner_id).toBe(partnerId);
  });

  // ML-0011 planning: an empty restaurant means the whole company, so it is never taken
  // from the context.
  it("fills a role assignment's partner from the context, but never its restaurant", async () => {
    const [roleAssignment] = await asApiWithContext<{
      partner_id: string;
      restaurant_id: string | null;
    }>(
      { partnerId, restaurantId },
      `insert into role_assignments (company_id, identity_id, role_id) values ('${companyId}', '${identityId}', '${ownerRoleId}') returning partner_id, restaurant_id`,
    );

    expect(roleAssignment).toEqual({
      partner_id: partnerId,
      restaurant_id: null,
    });
  });

  it('refuses the API the write when the context is empty', async () => {
    await expect(
      asApiWithContext(
        {},
        `insert into restaurants (name, slug, company_id, ${testRestaurantSettingsSql.columns}) values ('Nobody', 'nobody', '${companyId}', ${testRestaurantSettingsSql.values}) returning id`,
      ),
    ).rejects.toThrow('row-level security');
  });

  // The owner is past Row-Level Security; the empty default still stops the row.
  it('leaves the column empty, and so refused, when nothing sets the context', async () => {
    await expect(
      owner.$executeRaw`insert into restaurants (name, slug, company_id, time_zone, currency, language, published) values ('Nobody', 'nobody', ${companyId}::uuid, 'Asia/Yerevan', 'AMD', 'hy', false)`,
    ).rejects.toThrow('null value in column "partner_id"');
  });
});
