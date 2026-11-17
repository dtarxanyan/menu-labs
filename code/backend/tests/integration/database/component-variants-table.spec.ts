import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('the component variants table', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;

  // Partner P: restaurants A1 and A2 in one company. Partner Q: restaurant Q1.
  let partnerP: string;
  let partnerQ: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let restaurantQ1: string;

  const chooseHeader = (partnerId: string, restaurantId: string) =>
    owner.componentVariant.create({
      data: { partnerId, restaurantId, kind: 'header', variant: 'standard' },
    });

  beforeAll(async () => {
    ownerSql = new Client({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    });
    await ownerSql.connect();
    api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();

    ({ partnerId: partnerP } = await createTestPartner(owner));
    ({ partnerId: partnerQ } = await createTestPartner(owner));
    const { companyId } = await createTestCompany(owner, partnerP);
    ({ restaurantId: restaurantA1 } = await createTestRestaurant(
      owner,
      partnerP,
      companyId,
    ));
    ({ restaurantId: restaurantA2 } = await createTestRestaurant(
      owner,
      partnerP,
      companyId,
    ));
    ({ restaurantId: restaurantQ1 } = await createTestRestaurant(
      owner,
      partnerQ,
    ));
    await chooseHeader(partnerP, restaurantA1);
    await chooseHeader(partnerP, restaurantA2);
    await chooseHeader(partnerQ, restaurantQ1);
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerP);
    await removeTestPartner(owner, partnerQ);
    await api.end();
    await ownerSql.end();
    await owner.$disconnect();
  });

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

  it("shows the API only the restaurant's own rows — by the policy alone", async () => {
    const seenAtA1 = await asApiWithContext<{ restaurant_id: string }>(
      { partnerId: partnerP, restaurantId: restaurantA1 },
      'select restaurant_id from component_variants',
    );
    expect(seenAtA1.map((row) => row.restaurant_id)).toEqual([restaurantA1]);

    await expect(
      asApiWithContext(
        { partnerId: partnerP },
        'select id from component_variants',
      ),
    ).resolves.toEqual([]);
    await expect(
      asApiWithContext({}, 'select id from component_variants'),
    ).resolves.toEqual([]);
  });

  it('has Row-Level Security, forced', async () => {
    const { rows } = await ownerSql.query(
      "select relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = 'component_variants'",
    );

    expect(rows).toEqual([{ relrowsecurity: true, relforcerowsecurity: true }]);
  });

  it('lets the API role only read it: nothing chooses a variant yet', async () => {
    const { rows } = await ownerSql.query(
      "select string_agg(privilege_type, ',' order by privilege_type) as privileges from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = 'component_variants'",
    );

    expect(rows).toEqual([{ privileges: 'SELECT' }]);
  });

  it('refuses a second choice of one kind in one restaurant', async () => {
    await expect(chooseHeader(partnerP, restaurantA1)).rejects.toThrow(
      /Unique constraint/,
    );
  });

  it('refuses a kind that does not exist', async () => {
    await expect(
      ownerSql.query(
        "insert into component_variants (partner_id, restaurant_id, kind, variant) values ($1, $2, 'footer', 'standard')",
        [partnerP, restaurantA1],
      ),
    ).rejects.toThrow('invalid input value for enum component_variants_kind');
  });
});
