import { Controller, Get, Module, Post } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../../src/app/app.module';
import { findRoutesWithoutPolicy } from '../../support/routes';
import { startTestApp } from '../../support/test-app';

/** Closed routes the config does not name, beside the application's own. */
@Controller('policy-check')
class PolicyCheckController {
  @Get(':id')
  readOne() {
    return { reached: true };
  }

  @Post()
  create() {
    return { reached: true };
  }
}

@Module({ controllers: [PolicyCheckController] })
class PolicyCheckModule {}

const startApp = async (
  imports: NonNullable<
    Parameters<typeof Test.createTestingModule>[0]['imports']
  >,
) =>
  startTestApp(
    await Test.createTestingModule({
      imports: [...imports, DiscoveryModule],
    }).compile(),
  );

describe('every closed route has a policy', () => {
  // AC2
  it('holds for the real application', async () => {
    const app = await startApp([AppModule]);
    try {
      expect(findRoutesWithoutPolicy(app)).toEqual([]);
    } finally {
      await app.close();
    }
  });

  // AC2
  it('names each closed route with no policy', async () => {
    const app = await startApp([AppModule, PolicyCheckModule]);
    try {
      expect(findRoutesWithoutPolicy(app).sort()).toEqual([
        'GET /api/policy-check/placeholder (policyCheck.readOne)',
        'POST /api/policy-check (policyCheck.create)',
      ]);
    } finally {
      await app.close();
    }
  });
});
