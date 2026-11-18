import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { ImageService } from '../../../src/images/image.service';
import { ImagesModule } from '../../../src/images/images.module';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('ImageService, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let images: ImageService;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;
  let otherRestaurantId: string;

  const inRestaurant = <Result>(
    work: () => Promise<Result>,
    atRestaurant = restaurantId,
  ) =>
    scopeContext.runWithScope({ partnerId, restaurantId: atRestaurant }, work);

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(ImagesModule);
    await testingModule.init();
    images = testingModule.get(ImageService);
    scopeContext = testingModule.get(ScopeContextService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
    ({ restaurantId: otherRestaurantId } = await createTestRestaurant(
      owner,
      partnerId,
    ));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  it('gives every kind its default proportion: dish 16:10, category 21:9', async () => {
    await expect(inRestaurant(() => images.findProportions())).resolves.toEqual(
      {
        dish: { width: 16, height: 10 },
        category: { width: 21, height: 9 },
      },
    );
  });

  it("lays a restaurant's own proportion over the default of that kind only", async () => {
    // Written as the owner: nothing chooses a proportion yet (ML-0017 planning).
    await owner.imageProportion.create({
      data: { partnerId, restaurantId, kind: 'dish', width: 1, height: 1 },
    });

    await expect(inRestaurant(() => images.findProportions())).resolves.toEqual(
      {
        dish: { width: 1, height: 1 },
        category: { width: 21, height: 9 },
      },
    );
    // Another restaurant's choice is not this one's.
    await expect(
      inRestaurant(() => images.findProportions(), otherRestaurantId),
    ).resolves.toEqual({
      dish: { width: 16, height: 10 },
      category: { width: 21, height: 9 },
    });
  });
});
