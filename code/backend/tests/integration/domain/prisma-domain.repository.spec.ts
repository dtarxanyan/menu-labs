import type { TestingModule } from '@nestjs/testing';
import { seedDatabase } from '../../../prisma/seed';
import { DomainModule } from '../../../src/domain/domain.module';
import {
  domainRepositoryToken,
  type DomainRepository,
} from '../../../src/domain/domain.repository';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { removeTestPartner } from '../../support/test-data';

describe('PrismaDomainRepository', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let domains: DomainRepository;
  let menuLabsPartnerId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(DomainModule);
    await testingModule.init();
    domains = testingModule.get(domainRepositoryToken);

    await seedDatabase(owner);
    menuLabsPartnerId = (
      await owner.domain.findUniqueOrThrow({
        where: { hostname: 'menulabs.localhost' },
      })
    ).partnerId;
  });

  afterAll(async () => {
    await removeTestPartner(owner, menuLabsPartnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // AC7
  it('finds MenuLabs from menulabs.localhost with no partner in context', async () => {
    expect(
      testingModule.get(ScopeContextService).currentScope(),
    ).toBeUndefined();

    await expect(
      domains.findPartnerIdByHostname('menulabs.localhost'),
    ).resolves.toBe(menuLabsPartnerId);
  });

  it('finds no partner for a host nobody owns', async () => {
    await expect(
      domains.findPartnerIdByHostname('nobody.localhost'),
    ).resolves.toBeNull();
  });

  it('finds the partner whatever the letter case of the host', async () => {
    await expect(
      domains.findPartnerIdByHostname('MenuLabs.LOCALHOST'),
    ).resolves.toBe(menuLabsPartnerId);
  });

  it('refuses to store a hostname with capital letters, so case cannot duplicate one', async () => {
    await expect(
      owner.domain.create({
        data: { partnerId: menuLabsPartnerId, hostname: 'MenuLabs.localhost' },
      }),
    ).rejects.toThrow('domains_hostname_lowercase');
  });
});
