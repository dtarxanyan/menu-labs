import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

async function connect(connectionString: string | undefined): Promise<Client> {
  const client = new Client({ connectionString });
  await client.connect();
  return client;
}

const newTables = ['identities', 'one_time_codes', 'restaurant_staff'];

describe('the identities, restaurant staff and one-time code tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;
  let partnerId: string;
  let restaurantId: string;
  let otherRestaurantId: string;
  let staffIdentityId: string;

  beforeAll(async () => {
    ownerSql = await connect(process.env.MIGRATION_DATABASE_URL);
    api = await connect(process.env.DATABASE_URL);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
    ({ restaurantId: otherRestaurantId } = await createTestRestaurant(
      owner,
      partnerId,
    ));
    const identity = await owner.identity.create({
      data: { email: `staff-${partnerId}@example.com`, passwordHash: 'hash' },
    });
    staffIdentityId = identity.id;
    await owner.restaurantStaff.create({
      data: {
        partnerId,
        restaurantId,
        identityId: staffIdentityId,
        role: 'owner',
      },
    });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await ownerSql.end();
    await api.end();
  });

  // Runs `statement` as the API's role, inside a transaction with the given context.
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

  it('exist, with the role enum', async () => {
    const { rows: tables } = await ownerSql.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1) order by table_name",
      [newTables],
    );
    const { rows: roleValues } = await ownerSql.query<{ value: string }>(
      'select unnest(enum_range(null::restaurant_staff_role))::text as value',
    );

    expect(tables.map((row) => row.table_name)).toEqual(newTables);
    expect(roleValues.map((row) => row.value)).toEqual([
      'owner',
      'admin',
      'cook',
      'accountant',
    ]);
  });

  it('put Row-Level Security on restaurant staff only — the other two are platform-level', async () => {
    const { rows } = await ownerSql.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      "select relname, relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = any($1) order by relname",
      [newTables],
    );

    expect(rows).toEqual([
      {
        relname: 'identities',
        relrowsecurity: false,
        relforcerowsecurity: false,
      },
      {
        relname: 'one_time_codes',
        relrowsecurity: false,
        relforcerowsecurity: false,
      },
      {
        relname: 'restaurant_staff',
        relrowsecurity: true,
        relforcerowsecurity: true,
      },
    ]);
  });

  it('give the API role only SELECT and INSERT on each', async () => {
    const { rows } = await ownerSql.query<{
      table_name: string;
      privilege_type: string;
    }>(
      "select table_name, privilege_type from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) order by table_name, privilege_type",
      [newTables],
    );

    expect(rows).toEqual(
      newTables.flatMap((table) => [
        { table_name: table, privilege_type: 'INSERT' },
        { table_name: table, privilege_type: 'SELECT' },
      ]),
    );
  });

  it('show the API no staff without both a partner and a restaurant in context', async () => {
    await expect(
      asApiWithContext({}, 'select id from restaurant_staff'),
    ).resolves.toEqual([]);
    await expect(
      asApiWithContext({ partnerId }, 'select id from restaurant_staff'),
    ).resolves.toEqual([]);
  });

  it("show the API only the restaurant's own staff", async () => {
    await expect(
      asApiWithContext<{ identity_id: string }>(
        { partnerId, restaurantId },
        'select identity_id from restaurant_staff',
      ),
    ).resolves.toEqual([{ identity_id: staffIdentityId }]);
    await expect(
      asApiWithContext(
        { partnerId, restaurantId: otherRestaurantId },
        'select identity_id from restaurant_staff',
      ),
    ).resolves.toEqual([]);
  });

  it('refuse the API a staff row for a restaurant other than the one in context', async () => {
    const otherIdentity = await owner.identity.create({
      data: { email: `other-${partnerId}@example.com`, passwordHash: 'hash' },
    });

    await expect(
      asApiWithContext(
        { partnerId, restaurantId },
        `insert into restaurant_staff (partner_id, restaurant_id, identity_id, role) values ('${partnerId}', '${otherRestaurantId}', '${otherIdentity.id}', 'owner')`,
      ),
    ).rejects.toThrow('row-level security');
  });

  it('refuse a second staff account for the same identity under one partner', async () => {
    await expect(
      owner.restaurantStaff.create({
        data: {
          partnerId,
          restaurantId: otherRestaurantId,
          identityId: staffIdentityId,
          role: 'admin',
        },
      }),
    ).rejects.toThrow('Unique constraint');
  });

  it('refuse an email that is not in lower case', async () => {
    await expect(
      ownerSql.query(
        "insert into identities (email, password_hash) values ('Owner@Example.com', 'hash')",
      ),
    ).rejects.toThrow('identities_email_lowercase');
  });

  it('refuse a second identity with the same email', async () => {
    await expect(
      owner.identity.create({
        data: { email: `staff-${partnerId}@example.com`, passwordHash: 'hash' },
      }),
    ).rejects.toThrow('Unique constraint');
  });
});
