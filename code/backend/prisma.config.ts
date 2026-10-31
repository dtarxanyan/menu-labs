import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, env } from 'prisma/config';

// Prisma 7 no longer reads .env itself. loadEnvFile never overrides a setting already in
// the environment, so the integration tests' own MIGRATION_DATABASE_URL wins.
const localSettingsFile = join(__dirname, '.env');
if (existsSync(localSettingsFile)) {
  process.loadEnvFile(localSettingsFile);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  // Migrations run as the owner, never as the API's role (ADR-0008).
  datasource: {
    url: env('MIGRATION_DATABASE_URL'),
  },
});
