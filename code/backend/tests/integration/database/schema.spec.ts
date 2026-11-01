import { Client } from 'pg';

async function connect(connectionString: string | undefined): Promise<Client> {
  const client = new Client({ connectionString });
  await client.connect();
  return client;
}

describe('the first migration', () => {
  let owner: Client;
  let api: Client;

  beforeAll(async () => {
    owner = await connect(process.env.MIGRATION_DATABASE_URL);
    api = await connect(process.env.DATABASE_URL);
  });

  afterAll(async () => {
    await owner.end();
    await api.end();
  });

  // AC1
  it('creates the partner, domain lookup and restaurant tables', async () => {
    const { rows } = await owner.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name <> '_prisma_migrations' order by table_name",
    );

    // The tables of later migrations are checked in their own files.
    expect(rows.map((row) => row.table_name)).toEqual(
      expect.arrayContaining(['domains', 'partners', 'restaurants']),
    );
  });

  // AC1 — policies on and forced; none on the platform-level domain lookup
  it('enables and forces Row-Level Security on partners and restaurants only', async () => {
    const { rows } = await owner.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      "select relname, relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname in ('partners', 'domains', 'restaurants') order by relname",
    );

    expect(rows).toEqual([
      { relname: 'domains', relrowsecurity: false, relforcerowsecurity: false },
      { relname: 'partners', relrowsecurity: true, relforcerowsecurity: true },
      {
        relname: 'restaurants',
        relrowsecurity: true,
        relforcerowsecurity: true,
      },
    ]);
  });

  // AC1
  it('gives partners and restaurants a policy each', async () => {
    const { rows } = await owner.query<{ tablename: string }>(
      "select tablename from pg_policies where schemaname = 'public' and tablename in ('partners', 'domains', 'restaurants') order by tablename",
    );

    expect(rows.map((row) => row.tablename)).toEqual([
      'partners',
      'restaurants',
    ]);
  });

  it('lets the API read the domain lookup with no partner in context', async () => {
    await expect(
      api.query('select hostname from domains'),
    ).resolves.toBeDefined();
  });

  it.each([
    [
      'domains',
      "insert into domains (partner_id, hostname) values (uuidv7(), 'evil.localhost')",
    ],
    ['partners', "insert into partners (name) values ('Evil Partner')"],
  ])(
    'refuses the API any write to %s — they are created by hand',
    async (_table, statement) => {
      await expect(api.query(statement)).rejects.toThrow('permission denied');
    },
  );
});
