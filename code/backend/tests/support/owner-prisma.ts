import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';

/**
 * A plain Prisma client connected as the owner, for setting up and checking test data.
 * The owner is a superuser in the test database, so Row-Level Security does not apply
 * to it — never use it to test isolation.
 */
export function createOwnerPrisma(): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    }),
  });
}
