import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import {
  PostgreSqlContainer,
  StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { requiredSettings } from '../../src/config/configuration';

const backendRoot = join(__dirname, '..', '..');
const createAppRoleScript = join(
  backendRoot,
  '..',
  '..',
  'compose',
  'postgres',
  'create-app-role.sh',
);

// The global setup and teardown run in one process; Jest gives them no other way to
// hand the container from one to the other.
const containerHolder = globalThis as {
  testDatabaseContainer?: StartedPostgreSqlContainer;
};

/**
 * Starts a clean Postgres 18 with the same database, roles and passwords as
 * code/backend/.env, applies the migrations, and points DATABASE_URL and
 * MIGRATION_DATABASE_URL at it, so every test worker — and anything that reads those
 * settings — uses it. The API's other settings are taken from code/backend/.env too.
 */
export async function startTestDatabase(): Promise<void> {
  // Parsed, not loaded: loading would point process.env at the local database.
  const localSettings = parseEnv(
    readFileSync(join(backendRoot, '.env'), 'utf-8'),
  );
  const setting = (name: string): string => {
    const value = localSettings[name];
    if (!value) {
      throw new Error(`code/backend/.env has no ${name}`);
    }
    return value;
  };
  const databaseName = setting('POSTGRES_DB');
  const ownerUser = setting('POSTGRES_USER');
  const ownerPassword = setting('POSTGRES_PASSWORD');
  const appUser = setting('APP_DATABASE_USER');
  const appPassword = setting('APP_DATABASE_PASSWORD');

  const container = await new PostgreSqlContainer('postgres:18')
    .withDatabase(databaseName)
    .withUsername(ownerUser)
    .withPassword(ownerPassword)
    .withEnvironment({
      APP_DATABASE_USER: appUser,
      APP_DATABASE_PASSWORD: appPassword,
    })
    // The same script Compose runs, so the tests' app role is the local one.
    .withCopyFilesToContainer([
      {
        source: createAppRoleScript,
        target: '/docker-entrypoint-initdb.d/create-app-role.sh',
        mode: 0o755,
      },
    ])
    .start();

  const address = `${container.getHost()}:${container.getPort()}/${databaseName}`;
  process.env.MIGRATION_DATABASE_URL = `postgresql://${ownerUser}:${ownerPassword}@${address}`;
  process.env.DATABASE_URL = `postgresql://${appUser}:${appPassword}@${address}`;
  // Every other API setting comes from the local file; the database's are set above.
  for (const name of requiredSettings) {
    if (name !== 'DATABASE_URL') {
      process.env[name] = setting(name);
    }
  }
  containerHolder.testDatabaseContainer = container;

  // The same command a deploy runs, so the tests see exactly the migrations' result.
  execFileSync(
    process.execPath,
    [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'],
    { cwd: backendRoot, env: process.env, stdio: 'pipe' },
  );
}

export async function stopTestDatabase(): Promise<void> {
  await containerHolder.testDatabaseContainer?.stop();
}
