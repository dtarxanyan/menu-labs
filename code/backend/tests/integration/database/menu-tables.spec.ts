import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  removeTestIdentities,
  removeTestPartner,
  testRestaurantSettingsSql,
} from '../../support/test-data';

const menuTables = ['menu_history', 'menu_translations', 'menus'];

describe('the menus, menu translations and menu history tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;

  // Partner P: restaurants A1 and A2 in one company. Partner Q: restaurant Q1.
  let partnerP: string;
  let partnerQ: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let restaurantQ1: string;
  let identityId: string;
  const menuOf: Record<string, string> = {};

  const createMenuWithTextAndHistory = async (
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
        translations: {
          create: { partnerId, language: 'hy', name: 'Բար' },
        },
      },
      select: { id: true },
    });
    await owner.menuHistory.create({
      data: {
        partnerId,
        restaurantId,
        actionName: 'menu.create',
        identityId,
        recordsBefore: {},
        recordsAfter: { menus: [{ id: menu.id }] },
      },
    });
    return menu.id;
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
    ({ id: identityId } = await owner.identity.create({
      data: { email: `editor-${partnerP}@example.com`, passwordHash: 'hash' },
      select: { id: true },
    }));
    menuOf[restaurantA1] = await createMenuWithTextAndHistory(
      partnerP,
      restaurantA1,
    );
    menuOf[restaurantA2] = await createMenuWithTextAndHistory(
      partnerP,
      restaurantA2,
    );
    menuOf[restaurantQ1] = await createMenuWithTextAndHistory(
      partnerQ,
      restaurantQ1,
    );
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerP);
    await removeTestPartner(owner, partnerQ);
    await removeTestIdentities(owner, [identityId]);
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

  // AC9 — the database's side: another restaurant's menu is never seen
  it.each(menuTables)(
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
      [menuTables],
    );

    expect(rows).toEqual(
      menuTables.map((relname) => ({
        relname,
        relrowsecurity: true,
        relforcerowsecurity: true,
      })),
    );
  });

  it('give the API role only what it needs: no deleting a menu or a history row', async () => {
    const { rows } = await ownerSql.query(
      "select table_name, string_agg(privilege_type, ',' order by privilege_type) as privileges from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) group by table_name order by table_name",
      [menuTables],
    );

    expect(rows).toEqual([
      { table_name: 'menu_history', privileges: 'INSERT,SELECT' },
      {
        table_name: 'menu_translations',
        privileges: 'DELETE,INSERT,SELECT,UPDATE',
      },
      { table_name: 'menus', privileges: 'INSERT,SELECT,UPDATE' },
    ]);
  });

  it("refuse a translation for another restaurant's menu", async () => {
    await expect(
      ownerSql.query(
        "insert into menu_translations (partner_id, restaurant_id, menu_id, language, name) values ($1, $2, $3, 'en', 'Bar')",
        [partnerP, restaurantA2, menuOf[restaurantA1]],
      ),
    ).rejects.toThrow('menu_translations_menu_id_restaurant_id_fkey');
  });

  it("refuse a menu in another partner than its restaurant's", async () => {
    await expect(
      ownerSql.query(
        "insert into menus (partner_id, restaurant_id, slug, published, sort_order) values ($1, $2, 'crossed', false, 1)",
        [partnerQ, restaurantA1],
      ),
    ).rejects.toThrow('menus_restaurant_id_partner_id_fkey');
  });

  // AC4 — the database's side: a deleted menu's slug stays taken
  it('keep a slug taken while its menu is deleted', async () => {
    await ownerSql.query('update menus set deleted_at = now() where id = $1', [
      menuOf[restaurantA1],
    ]);
    try {
      await expect(
        ownerSql.query(
          "insert into menus (partner_id, restaurant_id, slug, published, sort_order) values ($1, $2, 'bar', false, 2)",
          [partnerP, restaurantA1],
        ),
      ).rejects.toThrow('menus_restaurant_id_slug_key');
    } finally {
      await ownerSql.query('update menus set deleted_at = null where id = $1', [
        menuOf[restaurantA1],
      ]);
    }
  });

  it('let two restaurants use one slug', async () => {
    await expect(
      owner.menu.count({ where: { slug: 'bar', partnerId: partnerP } }),
    ).resolves.toBe(2);
  });

  it('refuse a sort order below 1', async () => {
    await expect(
      ownerSql.query('update menus set sort_order = 0 where id = $1', [
        menuOf[restaurantA1],
      ]),
    ).rejects.toThrow('menus_sort_order_from_one');
  });

  it('refuse a second translation in the same language', async () => {
    await expect(
      ownerSql.query(
        "insert into menu_translations (partner_id, restaurant_id, menu_id, language, name) values ($1, $2, $3, 'hy', 'Again')",
        [partnerP, restaurantA1, menuOf[restaurantA1]],
      ),
    ).rejects.toThrow('menu_translations_menu_id_language_key');
  });
});

const migrationsFolder = join(
  __dirname,
  '..',
  '..',
  '..',
  'prisma',
  'migrations',
);
const menusMigration = '20261114230000_add_menus';

const migrationSql = (migration: string) =>
  readFileSync(join(migrationsFolder, migration, 'migration.sql'), 'utf-8');

// The test database already has every migration. So this builds a database of its own,
// stops just before the menus migration, puts a restaurant in it, and only then runs
// that migration — as on a database in use.
describe('the menus migration, on restaurants that exist before it', () => {
  const databaseName = `menus_${randomUUID().replaceAll('-', '')}`;
  let ownerSql: Client;
  let migratedSql: Client;

  beforeAll(async () => {
    ownerSql = new Client({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    });
    await ownerSql.connect();
    await ownerSql.query(`create database ${databaseName}`);
    const address = new URL(process.env.MIGRATION_DATABASE_URL as string);
    address.pathname = `/${databaseName}`;
    migratedSql = new Client({ connectionString: address.toString() });
    await migratedSql.connect();

    const earlierMigrations = readdirSync(migrationsFolder)
      .filter((entry) => /^\d{14}_/.test(entry) && entry < menusMigration)
      .sort();
    for (const migration of earlierMigrations) {
      await migratedSql.query(migrationSql(migration));
    }
  });

  afterAll(async () => {
    await migratedSql.end();
    await ownerSql.query(`drop database ${databaseName}`);
    await ownerSql.end();
  });

  // AC1 — spec FR2: restaurants that exist get "Main menu" too
  it('gives every existing restaurant an unpublished "Main menu" at main, first, in the three languages', async () => {
    const {
      rows: [partner],
    } = await migratedSql.query<{ id: string }>(
      "insert into partners (name) values ('Menus Partner') returning id",
    );
    const {
      rows: [company],
    } = await migratedSql.query<{ id: string }>(
      "insert into companies (partner_id, name) values ($1, 'Menus Company') returning id",
      [partner.id],
    );
    const {
      rows: [restaurant],
    } = await migratedSql.query<{ id: string }>(
      `insert into restaurants (partner_id, company_id, name, slug, ${testRestaurantSettingsSql.columns}) values ($1, $2, 'Old Grill', 'old-grill', ${testRestaurantSettingsSql.values}) returning id`,
      [partner.id, company.id],
    );

    await migratedSql.query(migrationSql(menusMigration));

    // The column as this migration made it; ML-0022 renamed it to sort_order after.
    const { rows: menus } = await migratedSql.query(
      'select restaurant_id, partner_id, slug, published, position, deleted_at from menus',
    );
    expect(menus).toEqual([
      {
        restaurant_id: restaurant.id,
        partner_id: partner.id,
        slug: 'main',
        published: false,
        position: 1,
        deleted_at: null,
      },
    ]);
    const { rows: translations } = await migratedSql.query(
      'select language, name, description from menu_translations order by language',
    );
    expect(translations).toEqual([
      { language: 'hy', name: 'Հիմնական մենյու', description: null },
      { language: 'en', name: 'Main menu', description: null },
      { language: 'ru', name: 'Основное меню', description: null },
    ]);
    await expect(
      migratedSql.query('select count(*)::int as count from menu_history'),
    ).resolves.toMatchObject({ rows: [{ count: 0 }] });
  });
});
