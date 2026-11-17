import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Scope } from '../database/scope-context.service';
import { Prisma, type DishCategory } from '../generated/prisma/client';
import type {
  DishCategoryRepository,
  PlaceWithCategory,
} from './dish-category.repository';

// A place counts only while its dish and its category are both there (ML-0016 planning).
// Through relations of the same class, tied by (…, restaurant_id) (nest-dev.md, Nested
// relations).
const bothEndsLive = {
  dish: { deletedAt: null },
  category: { deletedAt: null },
} as const;

// Ids are UUID v7, ordered by time: they settle two places at one sort order.
const inOrder = [{ sortOrder: 'asc' }, { id: 'asc' }] as const;

function restaurantOf(scope: Scope): string {
  if (!scope.restaurantId) {
    throw new Error('dish_categories needs a restaurant in scope');
  }
  return scope.restaurantId;
}

@Injectable()
export class PrismaDishCategoryRepository implements DishCategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  findPlace(categoryId: string, dishId: string): Promise<DishCategory | null> {
    return this.prisma.client.dishCategory.findFirst({
      where: { categoryId, dishId, ...bothEndsLive },
    });
  }

  listPlacesInCategories(categoryIds: string[]): Promise<DishCategory[]> {
    return this.prisma.client.dishCategory.findMany({
      where: { categoryId: { in: categoryIds }, ...bothEndsLive },
      orderBy: [{ categoryId: 'asc' }, ...inOrder],
    });
  }

  countPlacesInCategory(categoryId: string): Promise<number> {
    return this.prisma.client.dishCategory.count({
      where: { categoryId, ...bothEndsLive },
    });
  }

  listPlacesOfDishes(dishIds: string[]): Promise<PlaceWithCategory[]> {
    return this.prisma.client.dishCategory.findMany({
      where: { dishId: { in: dishIds }, ...bothEndsLive },
      include: {
        category: {
          include: { translations: { orderBy: { language: 'asc' } } },
        },
      },
      // Categories have no order of their own: the oldest first, as in their list.
      orderBy: { categoryId: 'asc' },
    });
  }

  listPlacesOfDishInLiveCategories(dishId: string): Promise<DishCategory[]> {
    return this.prisma.client.dishCategory.findMany({
      // The dish is named by the caller, deleted or not; only its categories must be live.
      where: { dishId, category: { deletedAt: null } },
      orderBy: { categoryId: 'asc' },
    });
  }

  createPlace(place: {
    categoryId: string;
    dishId: string;
    sortOrder: number;
  }): Promise<DishCategory> {
    // No partnerId or restaurantId: the scope gives them.
    return this.prisma.client.dishCategory.create({ data: place });
  }

  deletePlace(categoryId: string, dishId: string): Promise<DishCategory> {
    return this.prisma.client.dishCategory.delete({
      where: { dishId_categoryId: { dishId, categoryId } },
    });
  }

  setSortOrder(
    categoryId: string,
    dishId: string,
    sortOrder: number,
  ): Promise<DishCategory> {
    return this.prisma.client.dishCategory.update({
      where: { dishId_categoryId: { dishId, categoryId } },
      data: { sortOrder },
    });
  }

  async shiftSortOrders(
    categoryId: string,
    range: { from: number; to?: number },
    step: 1 | -1,
  ): Promise<void> {
    // One UPDATE for the whole range, never a row at a time (nest-dev.md, Data Access).
    await this.prisma.client.dishCategory.updateMany({
      where: {
        categoryId,
        sortOrder: { gte: range.from, lte: range.to },
        ...bothEndsLive,
      },
      data: { sortOrder: { increment: step } },
    });
  }

  async closeGapsLeftByDish(dishId: string): Promise<void> {
    // Raw SQL: each category moves the places after the dish's own sort order there — a
    // row compared with another row of its table, which one Prisma statement cannot say
    // (nest-dev.md, Data Access — raw SQL).
    await this.prisma.executeScopedRaw(
      (scope) => Prisma.sql`
        UPDATE dish_categories AS sibling
        SET sort_order = sibling.sort_order - 1, updated_at = now()
        FROM dish_categories AS left_place
        JOIN categories ON categories.id = left_place.category_id
          AND categories.deleted_at IS NULL
        WHERE left_place.dish_id = ${dishId}::uuid
          AND left_place.partner_id = ${scope.partnerId}::uuid
          AND left_place.restaurant_id = ${restaurantOf(scope)}::uuid
          AND sibling.partner_id = ${scope.partnerId}::uuid
          AND sibling.restaurant_id = ${restaurantOf(scope)}::uuid
          AND sibling.category_id = left_place.category_id
          AND sibling.sort_order > left_place.sort_order
          AND EXISTS (
            SELECT 1 FROM dishes
            WHERE dishes.id = sibling.dish_id AND dishes.deleted_at IS NULL
          )`,
    );
  }

  async openGapsForDish(dishId: string): Promise<void> {
    // Raw SQL, as above: each category has its own count and its own sort order to open
    // at. First the place goes no further than one past the places now there.
    await this.prisma.executeScopedRaw(
      (scope) => Prisma.sql`
        UPDATE dish_categories AS returning_place
        SET sort_order = LEAST(
              returning_place.sort_order,
              (SELECT count(*) + 1
               FROM dish_categories AS sibling
               JOIN dishes ON dishes.id = sibling.dish_id
                 AND dishes.deleted_at IS NULL
               WHERE sibling.category_id = returning_place.category_id
                 AND sibling.partner_id = ${scope.partnerId}::uuid
                 AND sibling.restaurant_id = ${restaurantOf(scope)}::uuid)
            ),
            updated_at = now()
        FROM categories
        WHERE categories.id = returning_place.category_id
          AND categories.deleted_at IS NULL
          AND returning_place.dish_id = ${dishId}::uuid
          AND returning_place.partner_id = ${scope.partnerId}::uuid
          AND returning_place.restaurant_id = ${restaurantOf(scope)}::uuid`,
    );
    // Then what stands there and after moves down; the dish is still deleted, so its own
    // place is not among them.
    await this.prisma.executeScopedRaw(
      (scope) => Prisma.sql`
        UPDATE dish_categories AS sibling
        SET sort_order = sibling.sort_order + 1, updated_at = now()
        FROM dish_categories AS returning_place
        JOIN categories ON categories.id = returning_place.category_id
          AND categories.deleted_at IS NULL
        WHERE returning_place.dish_id = ${dishId}::uuid
          AND returning_place.partner_id = ${scope.partnerId}::uuid
          AND returning_place.restaurant_id = ${restaurantOf(scope)}::uuid
          AND sibling.partner_id = ${scope.partnerId}::uuid
          AND sibling.restaurant_id = ${restaurantOf(scope)}::uuid
          AND sibling.category_id = returning_place.category_id
          AND sibling.sort_order >= returning_place.sort_order
          AND EXISTS (
            SELECT 1 FROM dishes
            WHERE dishes.id = sibling.dish_id AND dishes.deleted_at IS NULL
          )`,
    );
  }

  async renumberPlacesInCategory(categoryId: string): Promise<void> {
    // Raw SQL: every place gets its own new number, `row_number()`, which one Prisma
    // statement cannot give (nest-dev.md, Data Access — raw SQL).
    await this.prisma.executeScopedRaw(
      (scope) => Prisma.sql`
        UPDATE dish_categories AS place
        SET sort_order = numbered.new_sort_order, updated_at = now()
        FROM (
          SELECT sibling.id,
                 row_number() OVER (ORDER BY sibling.sort_order, sibling.id) AS new_sort_order
          FROM dish_categories AS sibling
          JOIN dishes ON dishes.id = sibling.dish_id AND dishes.deleted_at IS NULL
          WHERE sibling.category_id = ${categoryId}::uuid
            AND sibling.partner_id = ${scope.partnerId}::uuid
            AND sibling.restaurant_id = ${restaurantOf(scope)}::uuid
        ) AS numbered
        WHERE place.id = numbered.id
          AND place.sort_order <> numbered.new_sort_order`,
    );
  }
}
