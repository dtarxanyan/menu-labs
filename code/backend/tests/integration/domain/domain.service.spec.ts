import type { TestingModule } from '@nestjs/testing';
import { seedDatabase } from '../../../prisma/seed';
import { DomainModule } from '../../../src/domain/domain.module';
import { DomainService } from '../../../src/domain/domain.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { removeTestPartner } from '../../support/test-data';

describe('DomainService, on the seeded database', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let domainService: DomainService;
  let menuLabsPartnerId: string;
  let demoRestaurantId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(DomainModule);
    await testingModule.init();
    domainService = testingModule.get(DomainService);

    await seedDatabase(owner);
    ({ partnerId: menuLabsPartnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: 'menulabs.localhost' },
    }));
    ({ id: demoRestaurantId } = await owner.restaurant.findUniqueOrThrow({
      where: {
        partnerId_slug: { partnerId: menuLabsPartnerId, slug: 'demo' },
      },
    }));
  });

  afterAll(async () => {
    await removeTestPartner(owner, menuLabsPartnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // AC1
  it('resolves menulabs.localhost to MenuLabs, with no restaurant', async () => {
    await expect(
      domainService.resolveScope('menulabs.localhost'),
    ).resolves.toEqual({ partnerId: menuLabsPartnerId });
  });

  // AC2
  it('resolves demo.menulabs.localhost to MenuLabs and Demo Restaurant', async () => {
    await expect(
      domainService.resolveScope('demo.menulabs.localhost'),
    ).resolves.toEqual({
      partnerId: menuLabsPartnerId,
      restaurantId: demoRestaurantId,
    });
  });

  it('resolves nothing for a slug MenuLabs does not have', async () => {
    await expect(
      domainService.resolveScope('nobody.menulabs.localhost'),
    ).resolves.toBeNull();
  });
});
