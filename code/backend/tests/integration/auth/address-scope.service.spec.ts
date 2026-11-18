import { Module } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { seedDatabase } from '../../../prisma/seed';
import { AddressScopeService } from '../../../src/auth/address-scope.service';
import { DatabaseModule } from '../../../src/database/database.module';
import { PagesModule } from '../../../src/pages/pages.module';
import { RestaurantModule } from '../../../src/restaurant/restaurant.module';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { removeTestPartner } from '../../support/test-data';

/** `AddressScopeService` with the two modules it puts together, without the rest of `auth`. */
@Module({
  imports: [DatabaseModule, PagesModule, RestaurantModule],
  providers: [AddressScopeService],
})
class AddressScopeTestModule {}

describe('AddressScopeService, on the seeded database', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let addressScope: AddressScopeService;
  let menuLabsPartnerId: string;
  let demoRestaurantId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(AddressScopeTestModule);
    await testingModule.init();
    addressScope = testingModule.get(AddressScopeService);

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
      addressScope.resolveScope('menulabs.localhost'),
    ).resolves.toEqual({ partnerId: menuLabsPartnerId });
  });

  // AC2
  it('resolves demo.menulabs.localhost to MenuLabs and Demo Restaurant', async () => {
    await expect(
      addressScope.resolveScope('demo.menulabs.localhost'),
    ).resolves.toEqual({
      partnerId: menuLabsPartnerId,
      restaurantId: demoRestaurantId,
    });
  });

  it('resolves nothing for a slug MenuLabs does not have', async () => {
    await expect(
      addressScope.resolveScope('nobody.menulabs.localhost'),
    ).resolves.toBeNull();
  });

  // AC7 — MenuLabs is known there, for the 404 page's link to it
  it('gives a slug MenuLabs does not have its partner alone, as an address that names no restaurant', async () => {
    const resolved = await addressScope.resolveRequestAddress(
      'nobody.menulabs.localhost',
    );

    expect(resolved?.addressKind).toBe('unknownRestaurantAddress');
    expect(resolved?.scope).toEqual({
      partnerId: expect.any(String),
    });
  });
});
