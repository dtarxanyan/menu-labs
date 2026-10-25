import { Client } from 'pg';

async function queryAsOwner<Row extends object>(sql: string): Promise<Row[]> {
  const owner = new Client({
    connectionString: process.env.MIGRATION_DATABASE_URL,
  });
  await owner.connect();
  try {
    return (await owner.query<Row>(sql)).rows;
  } finally {
    await owner.end();
  }
}

describe('the API database role', () => {
  // AC3
  it('is neither superuser nor BYPASSRLS, so Row-Level Security applies to it', async () => {
    const roles = await queryAsOwner<{
      rolsuper: boolean;
      rolbypassrls: boolean;
    }>(
      "select rolsuper, rolbypassrls from pg_roles where rolname = 'menulabs_app'",
    );

    expect(roles).toEqual([{ rolsuper: false, rolbypassrls: false }]);
  });

  // AC3 — the API connects as this role, not as the owner
  it('is the role DATABASE_URL connects as', async () => {
    const api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();
    try {
      const { rows } = await api.query<{ current_user: string }>(
        'select current_user',
      );
      expect(rows).toEqual([{ current_user: 'menulabs_app' }]);
    } finally {
      await api.end();
    }
  });

  it('cannot create tables of its own', async () => {
    const api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();
    try {
      await expect(
        api.query('create table role_check (id int)'),
      ).rejects.toThrow('permission denied');
    } finally {
      await api.end();
    }
  });
});
