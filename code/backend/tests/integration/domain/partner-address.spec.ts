import { randomUUID } from 'node:crypto';
import type { TestingModule } from '@nestjs/testing';
import { DomainModule } from '../../../src/domain/domain.module';
import { DomainService } from '../../../src/domain/domain.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { createTestPartner, removeTestPartner } from '../../support/test-data';

describe("DomainService.findPartnerAddress — the partner's one domain", () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let domainService: DomainService;
  let partnerWithOne: { partnerId: string; hostname: string };
  let partnerWithTwo: { partnerId: string; hostname: string };
  let partnerWithNone: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(DomainModule);
    await testingModule.init();
    domainService = testingModule.get(DomainService);
    partnerWithOne = await createTestPartner(owner);
    partnerWithTwo = await createTestPartner(owner);
    await owner.domain.create({
      data: {
        partnerId: partnerWithTwo.partnerId,
        hostname: `second-${randomUUID()}.localhost`,
      },
    });
    ({ id: partnerWithNone } = await owner.partner.create({
      data: { name: 'No Domain' },
    }));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerWithOne.partnerId);
    await removeTestPartner(owner, partnerWithTwo.partnerId);
    await removeTestPartner(owner, partnerWithNone);
    await owner.$disconnect();
    await testingModule.close();
  });

  // AC5
  it('gives the domain of a partner that has one', async () => {
    await expect(
      domainService.findPartnerAddress(partnerWithOne.partnerId),
    ).resolves.toBe(partnerWithOne.hostname);
  });

  // ML-0008 planning: which of several is the main one is not decided (ADR-0012)
  it.each([
    ['several domains', () => partnerWithTwo.partnerId, 2],
    ['no domain', () => partnerWithNone, 0],
  ])(
    'refuses to choose for a partner with %s',
    async (_case, partnerId, count) => {
      await expect(
        domainService.findPartnerAddress(partnerId()),
      ).rejects.toThrow(`has ${count} domains; its main one is not decided`);
    },
  );
});
