import { Module } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { DatabaseModule } from '../../../src/database/database.module';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import {
  menuCategoryRepositoryToken,
  type MenuCategoryRepository,
} from '../../../src/menu-management/menu-category.repository';
import { PrismaMenuCategoryRepository } from '../../../src/menu-management/prisma-menu-category.repository';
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
      provide: menuCategoryRepositoryToken,
      useClass: PrismaMenuCategoryRepository,
    },
  ],
  exports: [menuCategoryRepositoryToken],
})
class MenuCategoryRepositoryTestModule {}

describe('PrismaMenuCategoryRepository, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let places: MenuCategoryRepository;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;
  let otherRestaurantId: string;
  let menuSlugNumber = 0;

  const inRestaurant = <Result>(work: () => Promise<Result>) =>
    scopeContext.runWithScope({ partnerId, restaurantId }, work);

  const createMenu = async (inRestaurantId = restaurantId) =>
    (
      await owner.menu.create({
        data: {
          partnerId,
          restaurantId: inRestaurantId,
          slug: `menu-${(menuSlugNumber += 1)}`,
          published: true,
          sortOrder: 1,
        },
        select: { id: true },
      })
    ).id;

  const createCategory = async (inRestaurantId = restaurantId) =>
    (
      await owner.category.create({
        data: { partnerId, restaurantId: inRestaurantId, shown: true },
        select: { id: true },
      })
    ).id;

  /** Puts categories into `menuId` at the sort orders given, in that order. */
  const placeAll = async (
    menuId: string,
    categoriesAt: [categoryId: string, sortOrder: number][],
    inRestaurantId = restaurantId,
  ) => {
    await owner.menuCategory.createMany({
      data: categoriesAt.map(([categoryId, sortOrder]) => ({
        partnerId,
        restaurantId: inRestaurantId,
        menuId,
        categoryId,
        sortOrder,
        shown: true,
      })),
    });
  };

  /** Every place in `menuId`, deleted ends too, as categoryId → sort order. */
  const sortOrdersIn = async (menuId: string) =>
    Object.fromEntries(
      (
        await owner.menuCategory.findMany({
          where: { menuId },
          select: { categoryId: true, sortOrder: true },
        })
      ).map((place) => [place.categoryId, place.sortOrder]),
    );

  const markDeleted = (table: 'menu' | 'category', id: string) =>
    table === 'menu'
      ? owner.menu.update({ where: { id }, data: { deletedAt: new Date() } })
      : owner.category.update({
          where: { id },
          data: { deletedAt: new Date() },
        });

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(
      MenuCategoryRepositoryTestModule,
    );
    await testingModule.init();
    places = testingModule.get(menuCategoryRepositoryToken);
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

  describe('skips a place whose category or menu is deleted', () => {
    it('in finding, listing, counting and shifting the places of a menu', async () => {
      const menu = await createMenu();
      const [first, deleted, last] = [
        await createCategory(),
        await createCategory(),
        await createCategory(),
      ];
      await placeAll(menu, [
        [first, 1],
        [deleted, 2],
        [last, 3],
      ]);
      await markDeleted('category', deleted);

      await expect(
        inRestaurant(() => places.findPlace(menu, deleted)),
      ).resolves.toBeNull();
      expect(
        (await inRestaurant(() => places.listPlacesInMenus([menu]))).map(
          (place) => place.categoryId,
        ),
      ).toEqual([first, last]);
      await expect(
        inRestaurant(() => places.countPlacesInMenu(menu)),
      ).resolves.toBe(2);

      await inRestaurant(() => places.shiftSortOrders(menu, { from: 1 }, 1));
      await expect(sortOrdersIn(menu)).resolves.toEqual({
        [first]: 2,
        [deleted]: 2,
        [last]: 4,
      });
    });

    it("in listing a category's places — but bringing it back still finds its own", async () => {
      const [liveMenu, deletedMenu] = [await createMenu(), await createMenu()];
      const category = await createCategory();
      await placeAll(liveMenu, [[category, 1]]);
      await placeAll(deletedMenu, [[category, 1]]);
      await markDeleted('menu', deletedMenu);

      const listed = await inRestaurant(() =>
        places.listPlacesOfCategories([category]),
      );
      expect(listed.map((place) => place.menu.id)).toEqual([liveMenu]);
      expect(listed[0].menu.slug).toMatch(/^menu-/);

      await markDeleted('category', category);
      await expect(
        inRestaurant(() => places.listPlacesOfCategories([category])),
      ).resolves.toEqual([]);
      expect(
        (
          await inRestaurant(() =>
            places.listPlacesOfCategoryInLiveMenus(category),
          )
        ).map((place) => place.menuId),
      ).toEqual([liveMenu]);
    });
  });

  it('closes the gap a deleted category leaves, in each menu at its own sort order', async () => {
    const [main, bar] = [await createMenu(), await createMenu()];
    const [soups, desserts, drinks, snacks, beer] = [
      await createCategory(),
      await createCategory(),
      await createCategory(),
      await createCategory(),
      await createCategory(),
    ];
    // Desserts is 2nd in Main, 1st in Bar.
    await placeAll(main, [
      [soups, 1],
      [desserts, 2],
      [drinks, 3],
      [snacks, 4],
    ]);
    await placeAll(bar, [
      [desserts, 1],
      [beer, 2],
    ]);
    await markDeleted('category', desserts);

    await inRestaurant(() => places.closeGapsLeftByCategory(desserts));

    // Its own places keep their old sort orders, for bringing it back.
    await expect(sortOrdersIn(main)).resolves.toEqual({
      [soups]: 1,
      [desserts]: 2,
      [drinks]: 2,
      [snacks]: 3,
    });
    await expect(sortOrdersIn(bar)).resolves.toEqual({
      [desserts]: 1,
      [beer]: 1,
    });

    // Brought back: the gaps open at its old sort orders again.
    await inRestaurant(() => places.openGapsForCategory(desserts));
    await owner.category.update({
      where: { id: desserts },
      data: { deletedAt: null },
    });
    await expect(sortOrdersIn(main)).resolves.toEqual({
      [soups]: 1,
      [desserts]: 2,
      [drinks]: 3,
      [snacks]: 4,
    });
    await expect(sortOrdersIn(bar)).resolves.toEqual({
      [desserts]: 1,
      [beer]: 2,
    });
  });

  it('brings a category back last where fewer places are left than its old sort order', async () => {
    const menu = await createMenu();
    const [first, second, returning] = [
      await createCategory(),
      await createCategory(),
      await createCategory(),
    ];
    await placeAll(menu, [
      [first, 1],
      [second, 2],
      [returning, 5],
    ]);
    await markDeleted('category', returning);

    await inRestaurant(() => places.openGapsForCategory(returning));

    await expect(sortOrdersIn(menu)).resolves.toEqual({
      [first]: 1,
      [second]: 2,
      [returning]: 3,
    });
  });

  it('numbers the places of a menu 1, 2, 3 again in their order, leaving a deleted one alone', async () => {
    const menu = await createMenu();
    const [first, second, deleted, third] = [
      await createCategory(),
      await createCategory(),
      await createCategory(),
      await createCategory(),
    ];
    await placeAll(menu, [
      [first, 1],
      [second, 3],
      [deleted, 4],
      [third, 6],
    ]);
    await markDeleted('category', deleted);

    await inRestaurant(() => places.renumberPlacesInMenu(menu));

    await expect(sortOrdersIn(menu)).resolves.toEqual({
      [first]: 1,
      [second]: 2,
      [deleted]: 4,
      [third]: 3,
    });
  });

  // AC12 — the raw statements touch only the restaurant in scope
  it("leaves another restaurant's places alone", async () => {
    const otherMenu = await createMenu(otherRestaurantId);
    const [first, second] = [
      await createCategory(otherRestaurantId),
      await createCategory(otherRestaurantId),
    ];
    await placeAll(
      otherMenu,
      [
        [first, 1],
        [second, 3],
      ],
      otherRestaurantId,
    );

    await inRestaurant(() => places.renumberPlacesInMenu(otherMenu));

    await expect(sortOrdersIn(otherMenu)).resolves.toEqual({
      [first]: 1,
      [second]: 3,
    });
  });
});
