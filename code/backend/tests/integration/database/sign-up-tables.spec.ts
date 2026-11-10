import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  removeTestIdentities,
  removeTestPartner,
} from '../../support/test-data';

async function connect(connectionString: string | undefined): Promise<Client> {
  const client = new Client({ connectionString });
  await client.connect();
  return client;
}

const newTables = ['identities', 'one_time_codes'];

// Restaurant staff were replaced by role assignments in ML-0011; their tests are in
// companies-and-role-assignments.spec.ts.
describe('the identities and one-time code tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let partnerId: string;
  let staffIdentityId: string;

  beforeAll(async () => {
    ownerSql = await connect(process.env.MIGRATION_DATABASE_URL);
    ({ partnerId } = await createTestPartner(owner));
    const identity = await owner.identity.create({
      data: { email: `staff-${partnerId}@example.com`, passwordHash: 'hash' },
    });
    staffIdentityId = identity.id;
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await removeTestIdentities(owner, [staffIdentityId]);
    await owner.$disconnect();
    await ownerSql.end();
  });

  it('exist', async () => {
    const { rows: tables } = await ownerSql.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1) order by table_name",
      [newTables],
    );

    expect(tables.map((row) => row.table_name)).toEqual(newTables);
  });

  it('put no Row-Level Security on either — both are platform-level', async () => {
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
    ]);
  });

  it('give the API role SELECT and INSERT on each, and UPDATE on codes to mark them used', async () => {
    const { rows } = await ownerSql.query<{
      table_name: string;
      privilege_type: string;
    }>(
      "select table_name, privilege_type from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) order by table_name, privilege_type",
      [newTables],
    );

    expect(rows).toEqual([
      { table_name: 'identities', privilege_type: 'INSERT' },
      { table_name: 'identities', privilege_type: 'SELECT' },
      { table_name: 'one_time_codes', privilege_type: 'INSERT' },
      { table_name: 'one_time_codes', privilege_type: 'SELECT' },
      { table_name: 'one_time_codes', privilege_type: 'UPDATE' },
    ]);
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
