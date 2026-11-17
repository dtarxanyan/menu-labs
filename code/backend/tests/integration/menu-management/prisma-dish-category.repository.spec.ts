import { Module } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { DatabaseModule } from '../../../src/database/database.module';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import {
  dishCategoryRepositoryToken,
  type DishCategoryRepository,
} from '../../../src/menu-management/dish-category.repository';
import { PrismaDishCategoryRepository } from '../../../src/menu-management/prisma-dish-category.repository';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

// The repository alone, without the rest of menu-management.
@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: dishCategoryRepositoryToken,
      useClass: PrismaDishCategoryRepository,
    },
  ],
  exports: [dishCategoryRepositoryToken],
})
class DishCategoryRepositoryTestModule {}

describe('PrismaDishCategoryRepository, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let places: DishCategoryRepository;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;
  let otherRestaurantId: string;

  const inRestaurant = <Result>(work: () => Promise<Result>) =>
    scopeContext.runWithScope({ partnerId, restaurantId }, work);

  const createCategory = async (inRestaurantId = restaurantId) =>
    (
      await owner.category.create({
        data: {
          partnerId,
          restaurantId: inRestaurantId,
          shown: true,
          translations: {
            create: { partnerId, language: 'hy', name: 'Աղցաններ' },
          },
        },
        select: { id: true },
      })
    ).id;

  const createDish = async (inRestaurantId = restaurantId) =>
    (
      await owner.dish.create({
        data: {
          partnerId,
          restaurantId: inRestaurantId,
          price: 1000,
          shown: true,
        },
        select: { id: true },
      })
    ).id;

  /** Puts dishes into `categoryId` at the sort orders given, in that order. */
  const placeAll = async (
    categoryId: string,
    dishesAt: [dishId: string, sortOrder: number][],
    inRestaurantId = restaurantId,
  ) => {
    await owner.dishCategory.createMany({
      data: dishesAt.map(([dishId, sortOrder]) => ({
        partnerId,
        restaurantId: inRestaurantId,
        categoryId,
        dishId,
        sortOrder,
      })),
    });
  };

  /** Every place in `categoryId`, deleted ends too, as dishId → sort order. */
  const sortOrdersIn = async (categoryId: string) =>
    Object.fromEntries(
      (
        await owner.dishCategory.findMany({
          where: { categoryId },
          select: { dishId: true, sortOrder: true },
        })
      ).map((place) => [place.dishId, place.sortOrder]),
    );

  const markDeleted = (table: 'dish' | 'category', id: string) =>
    table === 'dish'
      ? owner.dish.update({ where: { id }, data: { deletedAt: new Date() } })
      : owner.category.update({
          where: { id },
          data: { deletedAt: new Date() },
        });

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(
      DishCategoryRepositoryTestModule,
    );
    await testingModule.init();
    places = testingModule.get(dishCategoryRepositoryToken);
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

  describe('skips a place whose dish or category is deleted', () => {
    it('in finding, listing, counting and shifting the places of a category', async () => {
      const category = await createCategory();
      const [first, deleted, last] = [
        await createDish(),
        await createDish(),
        await createDish(),
      ];
      await placeAll(category, [
        [first, 1],
        [deleted, 2],
        [last, 3],
      ]);
      await markDeleted('dish', deleted);

      await expect(
        inRestaurant(() => places.findPlace(category, deleted)),
      ).resolves.toBeNull();
      expect(
        (
          await inRestaurant(() => places.listPlacesInCategories([category]))
        ).map((place) => place.dishId),
      ).toEqual([first, last]);
      await expect(
        inRestaurant(() => places.countPlacesInCategory(category)),
      ).resolves.toBe(2);

      await inRestaurant(() =>
        places.shiftSortOrders(category, { from: 1 }, 1),
      );
      await expect(sortOrdersIn(category)).resolves.toEqual({
        [first]: 2,
        [deleted]: 2,
        [last]: 4,
      });
    });

    it("in listing a dish's places — but bringing it back still finds its own", async () => {
      const [liveCategory, deletedCategory] = [
        await createCategory(),
        await createCategory(),
      ];
      const dish = await createDish();
      await placeAll(liveCategory, [[dish, 1]]);
      await placeAll(deletedCategory, [[dish, 1]]);
      await markDeleted('category', deletedCategory);

      const listed = await inRestaurant(() =>
        places.listPlacesOfDishes([dish]),
      );
      expect(listed.map((place) => place.category.id)).toEqual([liveCategory]);
      expect(listed[0].category.translations[0].name).toBe('Աղցաններ');

      await markDeleted('dish', dish);
      await expect(
        inRestaurant(() => places.listPlacesOfDishes([dish])),
      ).resolves.toEqual([]);
      expect(
        (
          await inRestaurant(() =>
            places.listPlacesOfDishInLiveCategories(dish),
          )
        ).map((place) => place.categoryId),
      ).toEqual([liveCategory]);
    });
  });

  it('closes the gap a deleted dish leaves, in each category at its own sort order', async () => {
    const [hot, snacks] = [await createCategory(), await createCategory()];
    const [soup, khachapuri, kebab, fries, nuts] = [
      await createDish(),
      await createDish(),
      await createDish(),
      await createDish(),
      await createDish(),
    ];
    // Khachapuri is 2nd in Hot, 1st in Snacks.
    await placeAll(hot, [
      [soup, 1],
      [khachapuri, 2],
      [kebab, 3],
      [fries, 4],
    ]);
    await placeAll(snacks, [
      [khachapuri, 1],
      [nuts, 2],
    ]);
    await markDeleted('dish', khachapuri);

    await inRestaurant(() => places.closeGapsLeftByDish(khachapuri));

    // Its own places keep their old sort orders, for bringing it back.
    await expect(sortOrdersIn(hot)).resolves.toEqual({
      [soup]: 1,
      [khachapuri]: 2,
      [kebab]: 2,
      [fries]: 3,
    });
    await expect(sortOrdersIn(snacks)).resolves.toEqual({
      [khachapuri]: 1,
      [nuts]: 1,
    });

    // Brought back: the gaps open at its old sort orders again.
    await inRestaurant(() => places.openGapsForDish(khachapuri));
    await owner.dish.update({
      where: { id: khachapuri },
      data: { deletedAt: null },
    });
    await expect(sortOrdersIn(hot)).resolves.toEqual({
      [soup]: 1,
      [khachapuri]: 2,
      [kebab]: 3,
      [fries]: 4,
    });
    await expect(sortOrdersIn(snacks)).resolves.toEqual({
      [khachapuri]: 1,
      [nuts]: 2,
    });
  });

  it('leaves the places in a deleted category alone when a dish is deleted', async () => {
    const [live, deleted] = [await createCategory(), await createCategory()];
    const [leaving, staying] = [await createDish(), await createDish()];
    await placeAll(live, [
      [leaving, 1],
      [staying, 2],
    ]);
    await placeAll(deleted, [
      [leaving, 1],
      [staying, 2],
    ]);
    await markDeleted('category', deleted);
    await markDeleted('dish', leaving);

    await inRestaurant(() => places.closeGapsLeftByDish(leaving));

    await expect(sortOrdersIn(live)).resolves.toEqual({
      [leaving]: 1,
      [staying]: 1,
    });
    await expect(sortOrdersIn(deleted)).resolves.toEqual({
      [leaving]: 1,
      [staying]: 2,
    });
  });

  it('brings a dish back last where fewer places are left than its old sort order', async () => {
    const category = await createCategory();
    const [first, second, returning] = [
      await createDish(),
      await createDish(),
      await createDish(),
    ];
    await placeAll(category, [
      [first, 1],
      [second, 2],
      [returning, 5],
    ]);
    await markDeleted('dish', returning);

    await inRestaurant(() => places.openGapsForDish(returning));

    await expect(sortOrdersIn(category)).resolves.toEqual({
      [first]: 1,
      [second]: 2,
      [returning]: 3,
    });
  });

  it('numbers the places of a category 1, 2, 3 again in their order, leaving a deleted one alone', async () => {
    const category = await createCategory();
    const [first, second, deleted, third] = [
      await createDish(),
      await createDish(),
      await createDish(),
      await createDish(),
    ];
    await placeAll(category, [
      [first, 1],
      [second, 3],
      [deleted, 4],
      [third, 6],
    ]);
    await markDeleted('dish', deleted);

    await inRestaurant(() => places.renumberPlacesInCategory(category));

    await expect(sortOrdersIn(category)).resolves.toEqual({
      [first]: 1,
      [second]: 2,
      [deleted]: 4,
      [third]: 3,
    });
  });

  // AC12 — the raw statements touch only the restaurant in scope
  it("leaves another restaurant's places alone", async () => {
    const otherCategory = await createCategory(otherRestaurantId);
    const [first, second] = [
      await createDish(otherRestaurantId),
      await createDish(otherRestaurantId),
    ];
    await placeAll(
      otherCategory,
      [
        [first, 1],
        [second, 3],
      ],
      otherRestaurantId,
    );
    await markDeleted('dish', first);

    await inRestaurant(() => places.renumberPlacesInCategory(otherCategory));
    await inRestaurant(() => places.closeGapsLeftByDish(first));

    await expect(sortOrdersIn(otherCategory)).resolves.toEqual({
      [first]: 1,
      [second]: 3,
    });
  });
});
