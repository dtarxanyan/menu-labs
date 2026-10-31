import { ConfigModule } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import { validateSettings } from '../../src/config/configuration';
import { DatabaseModule } from '../../src/database/database.module';

/**
 * The real DatabaseModule, on the test database. The settings come only from the
 * environment the global setup prepared; no .env file is read, so a test cannot reach
 * the local database.
 */
export async function createDatabaseTestingModule(
  ...extraModules: NonNullable<
    Parameters<typeof Test.createTestingModule>[0]['imports']
  >
): Promise<TestingModule> {
  return Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        validate: validateSettings,
      }),
      DatabaseModule,
      ...extraModules,
    ],
  }).compile();
}
