import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestIdentities,
  removeTestPartner,
} from '../../support/test-data';

const sessionTables = ['failed_sign_ins', 'sign_ins', 'tokens'];

describe('the SSO session, token and failed sign-in tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let identityId: string;
  let signInId: string;
  let partnerId: string;
  let restaurantId: string;

  beforeAll(async () => {
    ownerSql = new Client({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    });
    await ownerSql.connect();
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
    ({ id: identityId } = await owner.identity.create({
      data: {
        email: `session-tables-${Date.now()}@example.com`,
        passwordHash: 'hash',
      },
    }));
    ({ id: signInId } = await owner.signIn.create({
      data: { identityId, expiresAt: new Date(Date.now() + 60_000) },
    }));
  });

  afterAll(async () => {
    await removeTestIdentities(owner, [identityId]);
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await ownerSql.end();
  });

  it('put no Row-Level Security on any — all three are platform-level', async () => {
    const { rows } = await ownerSql.query<{
      relname: string;
      relrowsecurity: boolean;
    }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = any($1) order by relname",
      [sessionTables],
    );

    expect(rows).toEqual(
      sessionTables.map((relname) => ({ relname, relrowsecurity: false })),
    );
  });

  it('give the API role only what it needs on each', async () => {
    const { rows } = await ownerSql.query<{
      table_name: string;
      privilege_type: string;
    }>(
      "select table_name, privilege_type from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) order by table_name, privilege_type",
      [sessionTables],
    );

    expect(rows).toEqual([
      { table_name: 'failed_sign_ins', privilege_type: 'DELETE' },
      { table_name: 'failed_sign_ins', privilege_type: 'INSERT' },
      { table_name: 'failed_sign_ins', privilege_type: 'SELECT' },
      { table_name: 'failed_sign_ins', privilege_type: 'UPDATE' },
      { table_name: 'sign_ins', privilege_type: 'INSERT' },
      { table_name: 'sign_ins', privilege_type: 'SELECT' },
      { table_name: 'sign_ins', privilege_type: 'UPDATE' },
      { table_name: 'tokens', privilege_type: 'INSERT' },
      { table_name: 'tokens', privilege_type: 'SELECT' },
      { table_name: 'tokens', privilege_type: 'UPDATE' },
    ]);
  });

  it('know three kinds of token', async () => {
    const { rows } = await ownerSql.query<{ value: string }>(
      'select unnest(enum_range(null::tokens_kind))::text as value',
    );

    expect(rows.map((row) => row.value)).toEqual(['sso', 'access', 'refresh']);
  });

  it('refuse a second token with the same hash', async () => {
    const tokenHash = `hash-${signInId}`;
    await owner.token.create({ data: { signInId, kind: 'sso', tokenHash } });

    await expect(
      owner.token.create({ data: { signInId, kind: 'access', tokenHash } }),
    ).rejects.toThrow('Unique constraint');
  });

  it('refuse a failed sign-in email that is not in lower case', async () => {
    await expect(
      ownerSql.query(
        "insert into failed_sign_ins (email) values ('Someone@Example.com')",
      ),
    ).rejects.toThrow('failed_sign_ins_email_lowercase');
  });

  it('refuse a one-time code with no SSO session', async () => {
    await expect(
      ownerSql.query(
        `insert into one_time_codes (code_hash, identity_id, restaurant_id, expires_at) values ('no-session', '${identityId}', '${restaurantId}', now())`,
      ),
    ).rejects.toThrow('null value in column "sign_in_id"');
  });
});
