import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

const migrationsFolder = join(
  __dirname,
  '..',
  '..',
  '..',
  'prisma',
  'migrations',
);
const settingsMigration = '20261114214815_add_restaurant_settings';

const migrationSql = (migration: string) =>
  readFileSync(join(migrationsFolder, migration, 'migration.sql'), 'utf-8');

// The test database already has every migration. So this builds a database of its own,
// stops just before the settings migration, puts a restaurant in it, and only then runs
// that migration — as on a database in use.
describe('the restaurant settings migration, on restaurants that exist before it', () => {
  const databaseName = `settings_${randomUUID().replaceAll('-', '')}`;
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
      .filter((entry) => /^\d{14}_/.test(entry) && entry < settingsMigration)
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

  // AC1 — spec FR1: restaurants that exist get the same as a new one
  it('gives every existing restaurant Asia/Yerevan, AMD, Armenian, unpublished, and requires them after', async () => {
    const {
      rows: [partner],
    } = await migratedSql.query<{ id: string }>(
      "insert into partners (name) values ('Settings Partner') returning id",
    );
    const {
      rows: [company],
    } = await migratedSql.query<{ id: string }>(
      "insert into companies (partner_id, name) values ($1, 'Settings Company') returning id",
      [partner.id],
    );
    await migratedSql.query(
      "insert into restaurants (partner_id, company_id, name, slug) values ($1, $2, 'Old Grill', 'old-grill')",
      [partner.id, company.id],
    );

    await migratedSql.query(migrationSql(settingsMigration));

    const { rows } = await migratedSql.query(
      'select time_zone, currency, language, published from restaurants',
    );
    expect(rows).toEqual([
      {
        time_zone: 'Asia/Yerevan',
        currency: 'AMD',
        language: 'hy',
        published: false,
      },
    ]);
    await expect(
      migratedSql.query(
        "insert into restaurants (partner_id, company_id, name, slug) values ($1, $2, 'New Grill', 'new-grill')",
        [partner.id, company.id],
      ),
    ).rejects.toThrow('null value in column');
  });
});

describe('the restaurant settings columns', () => {
  const owner = createOwnerPrisma();
  let partnerId: string;
  let restaurantId: string;

  beforeAll(async () => {
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
  });

  it.each(['amd', 'AMDX', 'AM', 'A1D'])(
    'refuse %s as a currency: an ISO 4217 code is three capital letters',
    async (currency) => {
      await expect(
        owner.restaurant.update({
          where: { id: restaurantId },
          data: { currency },
        }),
      ).rejects.toThrow('restaurants_currency_iso_4217');
    },
  );

  it('refuse a language that is not one of the enum', async () => {
    await expect(
      owner.$executeRaw`update restaurants set language = 'fr' where id = ${restaurantId}::uuid`,
    ).rejects.toThrow('invalid input value for enum language');
  });
});
