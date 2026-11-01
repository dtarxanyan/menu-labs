import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

// The owner columns default to the context, so a write that leaves them out takes the
// partner and restaurant in context — and none at all without one (ML-0006).
describe('the owner columns default to the context', () => {
  const owner = createOwnerPrisma();
  let api: Client;
  let partnerId: string;
  let restaurantId: string;
  let identityId: string;

  beforeAll(async () => {
    api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
    ({ id: identityId } = await owner.identity.create({
      data: {
        email: `defaults-${partnerId}@example.com`,
        passwordHash: 'hash',
      },
    }));
  });

  afterAll(async () => {
    await owner.restaurantStaff.deleteMany({ where: { partnerId } });
    await owner.identity.delete({ where: { id: identityId } });
    await removeTestPartner(owner, partnerId);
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
      "insert into restaurants (name, slug) values ('Defaulted', 'defaulted') returning partner_id",
    );

    expect(restaurant.partner_id).toBe(partnerId);
  });

  it("fills a staff account's partner and restaurant from the context", async () => {
    const [staffAccount] = await asApiWithContext<{
      partner_id: string;
      restaurant_id: string;
    }>(
      { partnerId, restaurantId },
      `insert into restaurant_staff (identity_id, role) values ('${identityId}', 'owner') returning partner_id, restaurant_id`,
    );

    expect(staffAccount).toEqual({
      partner_id: partnerId,
      restaurant_id: restaurantId,
    });
  });

  it('refuses the API the write when the context is empty', async () => {
    await expect(
      asApiWithContext(
        {},
        "insert into restaurants (name, slug) values ('Nobody', 'nobody') returning id",
      ),
    ).rejects.toThrow('row-level security');
  });

  // The owner is past Row-Level Security; the empty default still stops the row.
  it('leaves the column empty, and so refused, when nothing sets the context', async () => {
    await expect(
      owner.$executeRaw`insert into restaurants (name, slug) values ('Nobody', 'nobody')`,
    ).rejects.toThrow('null value in column "partner_id"');
  });
});
