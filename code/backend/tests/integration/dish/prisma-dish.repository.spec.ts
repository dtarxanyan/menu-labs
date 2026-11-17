import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import {
  dishRepositoryToken,
  type DishRepository,
} from '../../../src/dish/dish.repository';
import {
  dishTranslationRepositoryToken,
  type DishTranslationRepository,
} from '../../../src/dish/dish-translation.repository';
import { DishModule } from '../../../src/dish/dish.module';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('PrismaDishRepository, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let dishes: DishRepository;
  let translations: DishTranslationRepository;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;
  let otherRestaurantId: string;

  const inRestaurant = <Result>(work: () => Promise<Result>) =>
    scopeContext.runWithScope({ partnerId, restaurantId }, work);

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(DishModule);
    await testingModule.init();
    dishes = testingModule.get(dishRepositoryToken);
    translations = testingModule.get(dishTranslationRepositoryToken);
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

  it('keeps a price and texts, and writes a language over', async () => {
    const created = await inRestaurant(() =>
      dishes.createDish({ price: 1500, shown: true }),
    );
    await inRestaurant(() => dishes.setPrice(created.id, 2500));
    await inRestaurant(() =>
      translations.saveTranslation({
        dishId: created.id,
        language: 'hy',
        name: 'Խորոված',
        description: null,
      }),
    );
    await inRestaurant(() =>
      translations.saveTranslation({
        dishId: created.id,
        language: 'hy',
        name: 'Խորոված խոզի',
        description: 'Ածուխի վրա',
      }),
    );

    await expect(
      inRestaurant(() => dishes.findDish(created.id)),
    ).resolves.toMatchObject({
      price: 2500,
      translations: [
        { language: 'hy', name: 'Խորոված խոզի', description: 'Ածուխի վրա' },
      ],
    });
  });

  it('hides a deleted dish everywhere but the deleted list, and brings it back', async () => {
    const created = await inRestaurant(() =>
      dishes.createDish({ price: 0, shown: true }),
    );

    await inRestaurant(() => dishes.deleteDish(created.id));
    await expect(
      inRestaurant(() => dishes.findDish(created.id)),
    ).resolves.toBeNull();
    expect(
      (await inRestaurant(() => dishes.listDishes())).map((dish) => dish.id),
    ).not.toContain(created.id);
    expect(
      (await inRestaurant(() => dishes.listDeletedDishes())).map(
        (dish) => dish.id,
      ),
    ).toContain(created.id);
    await expect(
      inRestaurant(() => dishes.findDeletedDish(created.id)),
    ).resolves.toMatchObject({ id: created.id });
    await expect(owner.dish.count({ where: { id: created.id } })).resolves.toBe(
      1,
    );

    await inRestaurant(() => dishes.restoreDish(created.id));
    await expect(
      inRestaurant(() => dishes.findDish(created.id)),
    ).resolves.toMatchObject({ id: created.id, deletedAt: null });
  });

  // AC12 — another restaurant's dish is not found
  it("does not find another restaurant's dish", async () => {
    const created = await inRestaurant(() =>
      dishes.createDish({ price: 100, shown: true }),
    );

    await expect(
      scopeContext.runWithScope(
        { partnerId, restaurantId: otherRestaurantId },
        () => dishes.findDish(created.id),
      ),
    ).resolves.toBeNull();
  });
});
