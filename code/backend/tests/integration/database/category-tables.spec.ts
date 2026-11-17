import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

const categoryTables = [
  'categories',
  'category_translations',
  'menu_categories',
];

describe('the categories, category translations and menu categories tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;

  // Partner P: restaurants A1 and A2 in one company. Partner Q: restaurant Q1.
  let partnerP: string;
  let partnerQ: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let restaurantQ1: string;
  const menuOf: Record<string, string> = {};
  const categoryOf: Record<string, string> = {};

  const createMenuAndCategory = async (
    partnerId: string,
    restaurantId: string,
  ) => {
    const menu = await owner.menu.create({
      data: {
        partnerId,
        restaurantId,
        slug: 'bar',
        published: false,
        sortOrder: 1,
      },
      select: { id: true },
    });
    const category = await owner.category.create({
      data: {
        partnerId,
        restaurantId,
        shown: true,
        translations: {
          create: { partnerId, language: 'hy', name: 'Աղցաններ' },
        },
        places: {
          create: { partnerId, menuId: menu.id, sortOrder: 1, shown: true },
        },
      },
      select: { id: true },
    });
    menuOf[restaurantId] = menu.id;
    categoryOf[restaurantId] = category.id;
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
    await createMenuAndCategory(partnerP, restaurantA1);
    await createMenuAndCategory(partnerP, restaurantA2);
    await createMenuAndCategory(partnerQ, restaurantQ1);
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

  // AC12 — the database's side: another restaurant's category is never seen
  it.each(categoryTables)(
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
      [categoryTables],
    );

    expect(rows).toEqual(
      categoryTables.map((relname) => ({
        relname,
        relrowsecurity: true,
        relforcerowsecurity: true,
      })),
    );
  });

  it('give the API role only what it needs: no deleting a category', async () => {
    const { rows } = await ownerSql.query(
      "select table_name, string_agg(privilege_type, ',' order by privilege_type) as privileges from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) group by table_name order by table_name",
      [categoryTables],
    );

    expect(rows).toEqual([
      { table_name: 'categories', privileges: 'INSERT,SELECT,UPDATE' },
      {
        table_name: 'category_translations',
        privileges: 'DELETE,INSERT,SELECT,UPDATE',
      },
      {
        table_name: 'menu_categories',
        privileges: 'DELETE,INSERT,SELECT,UPDATE',
      },
    ]);
  });

  it.each(['categories', 'menu_categories'])(
    'refuse a window on %s with one end only',
    async (table) => {
      await expect(
        ownerSql.query(
          `update ${table} set window_starts_at = '08:00' where restaurant_id = $1`,
          [restaurantA1],
        ),
      ).rejects.toThrow(`${table}_time_window_both_ends`);
    },
  );

  // AC4 — the database's side: a window whose start equals its end
  it.each(['categories', 'menu_categories'])(
    'refuse a window on %s that starts where it ends',
    async (table) => {
      await expect(
        ownerSql.query(
          `update ${table} set window_starts_at = '08:00', window_ends_at = '08:00' where restaurant_id = $1`,
          [restaurantA1],
        ),
      ).rejects.toThrow(`${table}_time_window_not_empty`);
    },
  );

  it.each(['categories', 'menu_categories'])(
    'keep a window on %s that runs across midnight',
    async (table) => {
      await ownerSql.query(
        `update ${table} set window_starts_at = '22:00', window_ends_at = '02:00' where restaurant_id = $1`,
        [restaurantA1],
      );
      try {
        const { rows } = await ownerSql.query(
          `select window_starts_at::text, window_ends_at::text from ${table} where restaurant_id = $1`,
          [restaurantA1],
        );
        expect(rows).toEqual([
          { window_starts_at: '22:00:00', window_ends_at: '02:00:00' },
        ]);
      } finally {
        await ownerSql.query(
          `update ${table} set window_starts_at = null, window_ends_at = null where restaurant_id = $1`,
          [restaurantA1],
        );
      }
    },
  );

  it('refuse a sort order below 1', async () => {
    await expect(
      ownerSql.query(
        'update menu_categories set sort_order = 0 where restaurant_id = $1',
        [restaurantA1],
      ),
    ).rejects.toThrow('menu_categories_sort_order_from_one');
  });

  it("refuse a place joining a menu and another restaurant's category", async () => {
    await expect(
      ownerSql.query(
        'insert into menu_categories (partner_id, restaurant_id, menu_id, category_id, sort_order, shown) values ($1, $2, $3, $4, 2, true)',
        [
          partnerP,
          restaurantA1,
          menuOf[restaurantA1],
          categoryOf[restaurantA2],
        ],
      ),
    ).rejects.toThrow('menu_categories_category_id_restaurant_id_fkey');
  });

  it('refuse a category twice in one menu', async () => {
    await expect(
      ownerSql.query(
        'insert into menu_categories (partner_id, restaurant_id, menu_id, category_id, sort_order, shown) values ($1, $2, $3, $4, 2, true)',
        [
          partnerP,
          restaurantA1,
          menuOf[restaurantA1],
          categoryOf[restaurantA1],
        ],
      ),
    ).rejects.toThrow('menu_categories_menu_id_category_id_key');
  });

  it("refuse a translation for another restaurant's category", async () => {
    await expect(
      ownerSql.query(
        "insert into category_translations (partner_id, restaurant_id, category_id, language, name) values ($1, $2, $3, 'en', 'Salads')",
        [partnerP, restaurantA2, categoryOf[restaurantA1]],
      ),
    ).rejects.toThrow('category_translations_category_id_restaurant_id_fkey');
  });

  it('refuse a second translation in the same language', async () => {
    await expect(
      ownerSql.query(
        "insert into category_translations (partner_id, restaurant_id, category_id, language, name) values ($1, $2, $3, 'hy', 'Again')",
        [partnerP, restaurantA1, categoryOf[restaurantA1]],
      ),
    ).rejects.toThrow('category_translations_category_id_language_key');
  });
});
