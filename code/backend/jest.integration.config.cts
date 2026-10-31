const { readFileSync } = require('fs');

// Reading the SWC compilation config for the spec files
const swcJestConfig = JSON.parse(
  readFileSync(`${__dirname}/.spec.swcrc`, 'utf-8'),
);

// Disable .swcrc look-up by SWC core because we're passing in swcJestConfig ourselves
swcJestConfig.swcrc = false;

module.exports = {
  displayName: 'backend-integration',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['@swc/jest', swcJestConfig],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  // The generated Prisma client imports its own files as `.js`; on disk they are `.ts`.
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  testMatch: ['<rootDir>/tests/integration/**/*.spec.ts'],
  // One Postgres container for the whole run (.claude/agents/nest-dev.md, Testing).
  globalSetup: '<rootDir>/tests/support/global-setup.ts',
  globalTeardown: '<rootDir>/tests/support/global-teardown.ts',
  // Each test file opens real database connections; the default 5 s is too tight.
  testTimeout: 30000,
  // One file at a time: the files share one database, and a few rows are fixed —
  // menulabs.localhost can exist only once — so files running together would collide.
  maxWorkers: 1,
  coverageDirectory: 'test-output/jest/integration-coverage',
};
