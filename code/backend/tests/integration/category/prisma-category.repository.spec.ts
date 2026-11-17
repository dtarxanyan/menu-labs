import type { TestingModule } from '@nestjs/testing';
import {
  categoryRepositoryToken,
  type CategoryRepository,
} from '../../../src/category/category.repository';
import { CategoryModule } from '../../../src/category/category.module';
import { dateToTimeOfDay } from '../../../src/common/time-of-day';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('PrismaCategoryRepository, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let categories: CategoryRepository;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;
  let otherRestaurantId: string;

  const inRestaurant = <Result>(work: () => Promise<Result>) =>
    scopeContext.runWithScope({ partnerId, restaurantId }, work);

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(CategoryModule);
    await testingModule.init();
    categories = testingModule.get(categoryRepositoryToken);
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

  it('keeps a time window as times of day, across midnight too, and clears it', async () => {
    const created = await inRestaurant(() =>
      categories.createCategory({ shown: true }),
    );

    const withWindow = await inRestaurant(() =>
      categories.setTimeWindow(created.id, {
        startsAt: '22:00',
        endsAt: '02:00',
      }),
    );
    expect(
      [withWindow.windowStartsAt, withWindow.windowEndsAt].map((time) =>
        dateToTimeOfDay(time as Date),
      ),
    ).toEqual(['22:00', '02:00']);

    const cleared = await inRestaurant(() =>
      categories.setTimeWindow(created.id, null),
    );
    expect([cleared.windowStartsAt, cleared.windowEndsAt]).toEqual([
      null,
      null,
    ]);
  });

  it('hides a deleted category everywhere but the deleted list, and brings it back', async () => {
    const created = await inRestaurant(() =>
      categories.createCategory({ shown: true }),
    );

    await inRestaurant(() => categories.deleteCategory(created.id));
    await expect(
      inRestaurant(() => categories.findCategory(created.id)),
    ).resolves.toBeNull();
    expect(
      (await inRestaurant(() => categories.listCategories())).map(
        (category) => category.id,
      ),
    ).not.toContain(created.id);
    expect(
      (await inRestaurant(() => categories.listDeletedCategories())).map(
        (category) => category.id,
      ),
    ).toContain(created.id);
    await expect(
      owner.category.count({ where: { id: created.id } }),
    ).resolves.toBe(1);

    await inRestaurant(() => categories.restoreCategory(created.id));
    await expect(
      inRestaurant(() => categories.findCategory(created.id)),
    ).resolves.toMatchObject({ id: created.id, deletedAt: null });
  });

  // AC12 — another restaurant's category is not found
  it("does not find another restaurant's category", async () => {
    const created = await inRestaurant(() =>
      categories.createCategory({ shown: true }),
    );

    await expect(
      scopeContext.runWithScope(
        { partnerId, restaurantId: otherRestaurantId },
        () => categories.findCategory(created.id),
      ),
    ).resolves.toBeNull();
  });
});
