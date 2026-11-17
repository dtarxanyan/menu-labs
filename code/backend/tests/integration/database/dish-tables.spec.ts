import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

const dishTables = ['dish_categories', 'dish_translations', 'dishes'];

describe('the dishes, dish translations and dish categories tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;

  // Partner P: restaurants A1 and A2 in one company. Partner Q: restaurant Q1.
  let partnerP: string;
  let partnerQ: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let restaurantQ1: string;
  const categoryOf: Record<string, string> = {};
  const dishOf: Record<string, string> = {};

  const createCategoryAndDish = async (
    partnerId: string,
    restaurantId: string,
  ) => {
    const category = await owner.category.create({
      data: { partnerId, restaurantId, shown: true },
      select: { id: true },
    });
    const dish = await owner.dish.create({
      data: {
        partnerId,
        restaurantId,
        price: 1500,
        shown: true,
        translations: {
          create: { partnerId, language: 'hy', name: 'Խորոված' },
        },
        places: {
          create: { partnerId, categoryId: category.id, sortOrder: 1 },
        },
      },
      select: { id: true },
    });
    categoryOf[restaurantId] = category.id;
    dishOf[restaurantId] = dish.id;
  };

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
    await createCategoryAndDish(partnerP, restaurantA1);
    await createCategoryAndDish(partnerP, restaurantA2);
    await createCategoryAndDish(partnerQ, restaurantQ1);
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

  // AC12 — the database's side: another restaurant's dish is never seen
  it.each(dishTables)(
    "show the API only the restaurant's own rows of %s — by the policy alone",
    async (table) => {
      const seenAtA1 = await asApiWithContext<{ restaurant_id: string }>(
        { partnerId: partnerP, restaurantId: restaurantA1 },
        `select restaurant_id from ${table}`,
      );
      expect(seenAtA1.map((row) => row.restaurant_id)).toEqual([restaurantA1]);

      await expect(
        asApiWithContext({ partnerId: partnerP }, `select id from ${table}`),
      ).resolves.toEqual([]);
      await expect(
        asApiWithContext({}, `select id from ${table}`),
      ).resolves.toEqual([]);
    },
  );

  it('put Row-Level Security on all three', async () => {
    const { rows } = await ownerSql.query(
      "select relname, relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = any($1) order by relname",
      [dishTables],
    );

    expect(rows).toEqual(
      dishTables.map((relname) => ({
        relname,
        relrowsecurity: true,
        relforcerowsecurity: true,
      })),
    );
  });

  it('give the API role only what it needs: no deleting a dish', async () => {
    const { rows } = await ownerSql.query(
      "select table_name, string_agg(privilege_type, ',' order by privilege_type) as privileges from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) group by table_name order by table_name",
      [dishTables],
    );

    expect(rows).toEqual([
      {
        table_name: 'dish_categories',
        privileges: 'DELETE,INSERT,SELECT,UPDATE',
      },
      {
        table_name: 'dish_translations',
        privileges: 'DELETE,INSERT,SELECT,UPDATE',
      },
      { table_name: 'dishes', privileges: 'INSERT,SELECT,UPDATE' },
    ]);
  });

  // AC1 — the database's side: a price below 0 or above 10 000 000
  it.each([-1, 10000001])('refuse a price of %i', async (price) => {
    await expect(
      ownerSql.query('update dishes set price = $1 where restaurant_id = $2', [
        price,
        restaurantA1,
      ]),
    ).rejects.toThrow('dishes_price_in_range');
  });

  it.each([0, 10000000])('keep a price of %i', async (price) => {
    await ownerSql.query(
      'update dishes set price = $1 where restaurant_id = $2',
      [price, restaurantA1],
    );
    try {
      const { rows } = await ownerSql.query(
        'select price from dishes where restaurant_id = $1',
        [restaurantA1],
      );
      expect(rows).toEqual([{ price }]);
    } finally {
      await ownerSql.query(
        'update dishes set price = 1500 where restaurant_id = $1',
        [restaurantA1],
      );
    }
  });

  it('refuse a price that is not a whole number', async () => {
    await expect(
      ownerSql.query(
        "update dishes set price = '1.5' where restaurant_id = $1",
        [restaurantA1],
      ),
    ).rejects.toThrow('invalid input syntax for type integer');
  });

  it('refuse a sort order below 1', async () => {
    await expect(
      ownerSql.query(
        'update dish_categories set sort_order = 0 where restaurant_id = $1',
        [restaurantA1],
      ),
    ).rejects.toThrow('dish_categories_sort_order_from_one');
  });

  it("refuse a place joining a dish and another restaurant's category", async () => {
    await expect(
      ownerSql.query(
        'insert into dish_categories (partner_id, restaurant_id, dish_id, category_id, sort_order) values ($1, $2, $3, $4, 2)',
        [
          partnerP,
          restaurantA1,
          dishOf[restaurantA1],
          categoryOf[restaurantA2],
        ],
      ),
    ).rejects.toThrow('dish_categories_category_id_restaurant_id_fkey');
  });

  it('refuse a dish twice in one category', async () => {
    await expect(
      ownerSql.query(
        'insert into dish_categories (partner_id, restaurant_id, dish_id, category_id, sort_order) values ($1, $2, $3, $4, 2)',
        [
          partnerP,
          restaurantA1,
          dishOf[restaurantA1],
          categoryOf[restaurantA1],
        ],
      ),
    ).rejects.toThrow('dish_categories_dish_id_category_id_key');
  });

  it("refuse a translation for another restaurant's dish", async () => {
    await expect(
      ownerSql.query(
        "insert into dish_translations (partner_id, restaurant_id, dish_id, language, name) values ($1, $2, $3, 'en', 'Barbecue')",
        [partnerP, restaurantA2, dishOf[restaurantA1]],
      ),
    ).rejects.toThrow('dish_translations_dish_id_restaurant_id_fkey');
  });

  it('refuse a second translation in the same language', async () => {
    await expect(
      ownerSql.query(
        "insert into dish_translations (partner_id, restaurant_id, dish_id, language, name) values ($1, $2, $3, 'hy', 'Again')",
        [partnerP, restaurantA1, dishOf[restaurantA1]],
      ),
    ).rejects.toThrow('dish_translations_dish_id_language_key');
  });
});
