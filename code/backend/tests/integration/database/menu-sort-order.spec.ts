import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import { testRestaurantSettingsSql } from '../../support/test-data';

const migrationsFolder = join(
  __dirname,
  '..',
  '..',
  '..',
  'prisma',
  'migrations',
);
const sortOrderMigration = '20261115120000_rename_menus_position_to_sort_order';

const migrationSql = (migration: string) =>
  readFileSync(join(migrationsFolder, migration, 'migration.sql'), 'utf-8');

// The test database already has every migration. So this builds a database of its own,
// stops just before the rename, puts menus in it, and only then renames — as on a
// database in use.
describe('the migration naming a menu’s place its sort order, on menus that exist before it', () => {
  const databaseName = `sort_order_${randomUUID().replaceAll('-', '')}`;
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
      .filter((entry) => /^\d{14}_/.test(entry) && entry < sortOrderMigration)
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

  // AC1
  it('keeps every menu’s place, now in sort_order, and leaves no column position', async () => {
    const {
      rows: [partner],
    } = await migratedSql.query<{ id: string }>(
      "insert into partners (name) values ('Sort Order Partner') returning id",
    );
    const {
      rows: [company],
    } = await migratedSql.query<{ id: string }>(
      "insert into companies (partner_id, name) values ($1, 'Sort Order Company') returning id",
      [partner.id],
    );
    const {
      rows: [restaurant],
    } = await migratedSql.query<{ id: string }>(
      `insert into restaurants (partner_id, company_id, name, slug, ${testRestaurantSettingsSql.columns})
       values ($1, $2, 'Old Grill', 'old-grill', ${testRestaurantSettingsSql.values}) returning id`,
      [partner.id, company.id],
    );
    for (const [slug, place] of [
      ['bar', 2],
      ['main', 1],
      ['lunch', 3],
    ] as const) {
      await migratedSql.query(
        'insert into menus (partner_id, restaurant_id, slug, published, position) values ($1, $2, $3, false, $4)',
        [partner.id, restaurant.id, slug, place],
      );
    }

    await migratedSql.query(migrationSql(sortOrderMigration));

    const { rows: menus } = await migratedSql.query(
      'select slug, sort_order from menus order by slug',
    );
    expect(menus).toEqual([
      { slug: 'bar', sort_order: 2 },
      { slug: 'lunch', sort_order: 3 },
      { slug: 'main', sort_order: 1 },
    ]);
    const { rows: columns } = await migratedSql.query(
      "select column_name from information_schema.columns where table_name = 'menus' and column_name in ('position', 'sort_order')",
    );
    expect(columns).toEqual([{ column_name: 'sort_order' }]);
    await expect(
      migratedSql.query("update menus set sort_order = 0 where slug = 'bar'"),
    ).rejects.toThrow('menus_sort_order_from_one');
  });
});
