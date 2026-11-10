import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { RestaurantModule } from '../../../src/restaurant/restaurant.module';
import { RestaurantService } from '../../../src/restaurant/restaurant.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe("RestaurantService — a company's restaurants, and a restaurant's company", () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let scopeContext: ScopeContextService;
  let restaurantService: RestaurantService;
  let partnerId: string;
  let otherPartnerId: string;
  let companyId: string;
  let olderRestaurant: string;
  let newerRestaurant: string;
  let otherPartnersRestaurant: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(RestaurantModule);
    await testingModule.init();
    scopeContext = testingModule.get(ScopeContextService);
    restaurantService = testingModule.get(RestaurantService);
    ({ partnerId } = await createTestPartner(owner));
    ({ partnerId: otherPartnerId } = await createTestPartner(owner));
    ({ companyId } = await createTestCompany(owner, partnerId));
    // Created newer first, so the order cannot come from the order of insertion.
    ({ restaurantId: newerRestaurant } = await createTestRestaurant(
      owner,
      partnerId,
      companyId,
    ));
    ({ restaurantId: olderRestaurant } = await createTestRestaurant(
      owner,
      partnerId,
      companyId,
    ));
    await owner.restaurant.update({
      where: { id: olderRestaurant },
      data: { createdAt: new Date('2026-01-01T00:00:00Z') },
    });
    await createTestRestaurant(owner, partnerId);
    ({ restaurantId: otherPartnersRestaurant } = await createTestRestaurant(
      owner,
      otherPartnerId,
    ));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await removeTestPartner(owner, otherPartnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // AC6
  it("lists only the company's restaurants, oldest first", async () => {
    const restaurants = await scopeContext.runWithScope({ partnerId }, () =>
      restaurantService.listRestaurantsOfCompany(companyId),
    );

    expect(restaurants.map((restaurant) => restaurant.id)).toEqual([
      olderRestaurant,
      newerRestaurant,
    ]);
  });

  it("lists none of a company under another partner's scope", async () => {
    await expect(
      scopeContext.runWithScope({ partnerId: otherPartnerId }, () =>
        restaurantService.listRestaurantsOfCompany(companyId),
      ),
    ).resolves.toEqual([]);
  });

  it("gives the restaurant's company, and nothing for another partner's restaurant", async () => {
    await expect(
      scopeContext.runWithScope(
        { partnerId, restaurantId: olderRestaurant },
        () => restaurantService.findCompanyIdOfRestaurant(olderRestaurant),
      ),
    ).resolves.toBe(companyId);
    await expect(
      scopeContext.runWithScope({ partnerId }, () =>
        restaurantService.findCompanyIdOfRestaurant(otherPartnersRestaurant),
      ),
    ).resolves.toBeNull();
  });
});
