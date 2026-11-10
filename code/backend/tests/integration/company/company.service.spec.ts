import type { TestingModule } from '@nestjs/testing';
import { CompanyModule } from '../../../src/company/company.module';
import { CompanyService } from '../../../src/company/company.service';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { createTestPartner, removeTestPartner } from '../../support/test-data';

describe('CompanyService.createCompany, on the real database', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let scopeContext: ScopeContextService;
  let companyService: CompanyService;
  let partnerId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(CompanyModule);
    await testingModule.init();
    scopeContext = testingModule.get(ScopeContextService);
    companyService = testingModule.get(CompanyService);
    ({ partnerId } = await createTestPartner(owner));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // AC1
  it('creates a company under the partner in scope', async () => {
    const { id } = await scopeContext.runWithScope({ partnerId }, () =>
      companyService.createCompany('Ararat Group'),
    );

    await expect(
      owner.company.findUniqueOrThrow({
        where: { id },
        select: { partnerId: true, name: true },
      }),
    ).resolves.toEqual({ partnerId, name: 'Ararat Group' });
  });

  it('cannot create a company with no partner in scope', async () => {
    await expect(companyService.createCompany('Nobody')).rejects.toThrow(
      'needs a scope',
    );
  });
});
