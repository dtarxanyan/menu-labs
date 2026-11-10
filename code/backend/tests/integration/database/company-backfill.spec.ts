import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';

const migrationsFolder = join(
  __dirname,
  '..',
  '..',
  '..',
  'prisma',
  'migrations',
);
const companiesMigration =
  '20261110120000_add_companies_roles_and_role_assignments';

const migrationSql = (migration: string) =>
  readFileSync(join(migrationsFolder, migration, 'migration.sql'), 'utf-8');

// The test database already has every migration, and nothing in it predates companies.
// So this builds a database of its own, stops just before the companies migration, puts
// restaurants in it, and only then runs that migration — as on a database in use.
describe('the companies migration, on restaurants that exist before it', () => {
  const databaseName = `backfill_${randomUUID().replaceAll('-', '')}`;
  let ownerSql: Client;
  let backfillSql: Client;

  beforeAll(async () => {
    ownerSql = new Client({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    });
    await ownerSql.connect();
    await ownerSql.query(`create database ${databaseName}`);
    const address = new URL(process.env.MIGRATION_DATABASE_URL as string);
    address.pathname = `/${databaseName}`;
    backfillSql = new Client({ connectionString: address.toString() });
    await backfillSql.connect();

    const earlierMigrations = readdirSync(migrationsFolder)
      .filter((entry) => /^\d{14}_/.test(entry) && entry < companiesMigration)
      .sort();
    for (const migration of earlierMigrations) {
      await backfillSql.query(migrationSql(migration));
    }
  });

  afterAll(async () => {
    await backfillSql.end();
    await ownerSql.query(`drop database ${databaseName}`);
    await ownerSql.end();
  });

  // AC2
  it('gives each existing restaurant a company of its own, named after it, under its partner', async () => {
    const {
      rows: [partner],
    } = await backfillSql.query<{ id: string }>(
      "insert into partners (name) values ('Backfill Partner') returning id",
    );
    await backfillSql.query(
      "insert into restaurants (partner_id, name, slug) values ($1, 'Ararat Grill', 'ararat-grill'), ($1, 'Ararat Steak', 'ararat-steak')",
      [partner.id],
    );

    await backfillSql.query(migrationSql(companiesMigration));

    const { rows } = await backfillSql.query<{
      restaurant: string;
      company: string;
      companyPartnerId: string;
      companyId: string;
    }>(
      `select restaurants.name as restaurant, companies.name as company,
              companies.partner_id as "companyPartnerId", companies.id as "companyId"
       from restaurants join companies on companies.id = restaurants.company_id
       order by restaurants.name`,
    );
    expect(
      rows.map(({ restaurant, company }) => ({ restaurant, company })),
    ).toEqual([
      { restaurant: 'Ararat Grill', company: 'Ararat Grill' },
      { restaurant: 'Ararat Steak', company: 'Ararat Steak' },
    ]);
    expect(rows.every((row) => row.companyPartnerId === partner.id)).toBe(true);
    expect(new Set(rows.map((row) => row.companyId)).size).toBe(2);
    const { rows: companyCount } = await backfillSql.query<{ count: string }>(
      'select count(*) from companies',
    );
    expect(companyCount[0].count).toBe('2');
    // The column that matched them lives only for the migration.
    const { rows: leftColumns } = await backfillSql.query(
      "select column_name from information_schema.columns where table_name = 'companies' and column_name = 'source_restaurant_id'",
    );
    expect(leftColumns).toEqual([]);
  });
});
