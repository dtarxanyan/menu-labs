import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { RestaurantAddressTakenError } from '../../../src/restaurant/errors/restaurant-address-taken.error';
import {
  restaurantRepositoryToken,
  type RestaurantRepository,
} from '../../../src/restaurant/restaurant.repository';
import { RestaurantModule } from '../../../src/restaurant/restaurant.module';
import { RestaurantService } from '../../../src/restaurant/restaurant.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  removeTestPartner,
  testRestaurantSettings,
} from '../../support/test-data';

describe('RestaurantService.createRestaurant, on the real database', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let scopeContext: ScopeContextService;
  let restaurantService: RestaurantService;
  let restaurants: RestaurantRepository;
  let partnerId: string;
  let otherPartnerId: string;
  let companyIds: Record<string, string>;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(RestaurantModule);
    await testingModule.init();
    scopeContext = testingModule.get(ScopeContextService);
    restaurantService = testingModule.get(RestaurantService);
    restaurants = testingModule.get(restaurantRepositoryToken);
    ({ partnerId } = await createTestPartner(owner));
    ({ partnerId: otherPartnerId } = await createTestPartner(owner));
    companyIds = {
      [partnerId]: (await createTestCompany(owner, partnerId)).companyId,
      [otherPartnerId]: (await createTestCompany(owner, otherPartnerId))
        .companyId,
    };
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await removeTestPartner(owner, otherPartnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  const createUnder = (ownerPartnerId: string, restaurantName: string) =>
    scopeContext.runWithScope({ partnerId: ownerPartnerId }, () =>
      restaurantService.createRestaurant(
        restaurantName,
        companyIds[ownerPartnerId],
      ),
    );

  // AC4
  it('gives each name its slug under one partner, numbering taken and reserved ones', async () => {
    const longName = `${'word '.repeat(12)}lastword`;
    const names = [
      'Burger House',
      'Ресторан Арарат',
      'Արարատ',
      '🍔🍔',
      'Admin',
      longName,
      'Burger House',
    ];
    const slugs: string[] = [];
    for (const name of names) {
      slugs.push((await createUnder(partnerId, name)).slug);
    }

    expect(slugs).toEqual([
      'burger-house',
      'restoran-ararat',
      'ararat',
      'restaurant',
      'admin-2',
      `${'word-'.repeat(11)}word`,
      'burger-house-2',
    ]);
  });

  it('stores the restaurant under the partner in scope, with its name as given', async () => {
    const { id } = await createUnder(partnerId, 'Café Crème');

    await expect(
      owner.restaurant.findUniqueOrThrow({ where: { id } }),
    ).resolves.toMatchObject({
      partnerId,
      name: 'Café Crème',
      slug: 'cafe-creme',
    });
  });

  it("numbers only against the partner's own slugs", async () => {
    await createUnder(otherPartnerId, 'Shared Name');
    await createUnder(otherPartnerId, 'Shared Name');

    await expect(createUnder(partnerId, 'Shared Name')).resolves.toMatchObject({
      slug: 'shared-name',
    });
  });

  it('finds a free number past the first batch of candidates', async () => {
    await owner.restaurant.createMany({
      data: Array.from({ length: 25 }, (_, index) => ({
        partnerId,
        companyId: companyIds[partnerId],
        name: 'Busy',
        slug: index === 0 ? 'busy' : `busy-${index + 1}`,
        ...testRestaurantSettings,
      })),
    });

    await expect(createUnder(partnerId, 'Busy')).resolves.toMatchObject({
      slug: 'busy-26',
    });
  });

  // SPEC-0001 §11 — another sign-up took the slug between the check and the write
  it('turns a slug taken at the same moment into RestaurantAddressTakenError', async () => {
    await createUnder(partnerId, 'Raced');

    await expect(
      scopeContext.runWithScope({ partnerId }, () =>
        restaurants.createRestaurant({
          name: 'Raced',
          slug: 'raced',
          companyId: companyIds[partnerId],
          ...testRestaurantSettings,
        }),
      ),
    ).rejects.toThrow(RestaurantAddressTakenError);
  });

  it('cannot create a restaurant with no partner in scope', async () => {
    await expect(
      restaurantService.createRestaurant('Nobody', companyIds[partnerId]),
    ).rejects.toThrow();
  });
});
