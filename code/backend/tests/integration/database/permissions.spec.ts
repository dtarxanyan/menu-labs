import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';

describe('the permissions and role permissions tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;

  beforeAll(async () => {
    ownerSql = new Client({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    });
    await ownerSql.connect();
    api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();
  });

  afterAll(async () => {
    await api.end();
    await ownerSql.end();
    await owner.$disconnect();
  });

  // AC1
  it('hold the four permissions, created by the migration', async () => {
    const permissions = await owner.permission.findMany({
      select: { name: true },
    });

    expect(permissions.map((permission) => permission.name).sort()).toEqual([
      'has_full_accountant_access',
      'has_full_admin_access',
      'has_full_cook_access',
      'has_full_owner_access',
    ]);
  });

  // AC1
  it('give each role its one permission, and nothing more', async () => {
    const roles = await owner.role.findMany({
      select: {
        name: true,
        rolePermissions: { select: { permission: { select: { name: true } } } },
      },
      orderBy: { name: 'asc' },
    });

    expect(
      roles.map((role) => ({
        role: role.name,
        permissions: role.rolePermissions.map(
          (rolePermission) => rolePermission.permission.name,
        ),
      })),
    ).toEqual([
      { role: 'accountant', permissions: ['has_full_accountant_access'] },
      { role: 'admin', permissions: ['has_full_admin_access'] },
      { role: 'cook', permissions: ['has_full_cook_access'] },
      // Its permissions come with the scan, ML-0028.
      { role: 'guest', permissions: [] },
      { role: 'owner', permissions: ['has_full_owner_access'] },
    ]);
  });

  it('refuse the same permission twice for one role', async () => {
    await expect(
      ownerSql.query(
        'insert into role_permissions (role_id, permission_id) select role_id, permission_id from role_permissions limit 1',
      ),
    ).rejects.toThrow('role_permissions_role_id_permission_id_key');
  });

  it('put no Row-Level Security on them: they belong to no partner', async () => {
    const { rows } = await ownerSql.query<{
      relname: string;
      relrowsecurity: boolean;
    }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = any($1) order by relname",
      [['permissions', 'role_permissions']],
    );

    expect(rows).toEqual([
      { relname: 'permissions', relrowsecurity: false },
      { relname: 'role_permissions', relrowsecurity: false },
    ]);
  });

  it('give the API role only SELECT on them', async () => {
    const { rows } = await ownerSql.query<{
      table_name: string;
      privilege_type: string;
    }>(
      "select table_name, privilege_type from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) order by table_name, privilege_type",
      [['permissions', 'role_permissions']],
    );

    expect(rows).toEqual([
      { table_name: 'permissions', privilege_type: 'SELECT' },
      { table_name: 'role_permissions', privilege_type: 'SELECT' },
    ]);
  });

  it('refuse the API any write to them', async () => {
    await expect(
      api.query("insert into permissions (name) values ('has_everything')"),
    ).rejects.toThrow('permission denied');
    await expect(api.query('delete from role_permissions')).rejects.toThrow(
      'permission denied',
    );
  });
});
