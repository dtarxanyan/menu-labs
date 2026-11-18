import { Injectable } from '@nestjs/common';
import { timeWindowColumns, type TimeWindow } from '../common/time-of-day';
import { PrismaService } from '../database/prisma.service';
import type { Scope } from '../database/scope-context.service';
import { Prisma, type MenuCategory } from '../generated/prisma/client';
import type {
  MenuCategoryRepository,
  PlaceWithCategoryAndDishes,
  PlaceWithMenu,
} from './menu-category.repository';

// A place counts only while its menu and its category are both there (ML-0016 planning).
// Through relations of the same class, tied by (…, restaurant_id) (nest-dev.md, Nested
// relations).
const bothEndsLive = {
  menu: { deletedAt: null },
  category: { deletedAt: null },
} as const;

// Ids are UUID v7, ordered by time: they settle two places at one sort order.
const inOrder = [{ sortOrder: 'asc' }, { id: 'asc' }] as const;

function restaurantOf(scope: Scope): string {
  if (!scope.restaurantId) {
    throw new Error('menu_categories needs a restaurant in scope');
  }
  return scope.restaurantId;
}

@Injectable()
export class PrismaMenuCategoryRepository implements MenuCategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  findPlace(menuId: string, categoryId: string): Promise<MenuCategory | null> {
    return this.prisma.client.menuCategory.findFirst({
      where: { menuId, categoryId, ...bothEndsLive },
    });
  }

  listPlacesInMenus(menuIds: string[]): Promise<MenuCategory[]> {
    return this.prisma.client.menuCategory.findMany({
      where: { menuId: { in: menuIds }, ...bothEndsLive },
      orderBy: [{ menuId: 'asc' }, ...inOrder],
    });
  }

  listForMenu(menuId: string): Promise<PlaceWithCategoryAndDishes[]> {
    // Every relation here is restaurant-owned and tied by (…, restaurant_id), so none is
    // wider than the place the scope let through (nest-dev.md, Nested relations). The
    // soft-delete extension does not see relations: a deleted dish is left out here.
    return this.prisma.client.menuCategory.findMany({
      where: { menuId, ...bothEndsLive },
      include: {
        category: {
          include: {
            translations: { orderBy: { language: 'asc' } },
            image: { select: { fileId: true } },
            dishPlaces: {
              where: { dish: { deletedAt: null } },
              include: {
                dish: {
                  include: {
                    translations: { orderBy: { language: 'asc' } },
                    image: { select: { fileId: true } },
                  },
                },
              },
              orderBy: [...inOrder],
            },
          },
        },
      },
      orderBy: [...inOrder],
    });
  }

  countPlacesInMenu(menuId: string): Promise<number> {
    return this.prisma.client.menuCategory.count({
      where: { menuId, ...bothEndsLive },
    });
  }

  listPlacesOfCategories(categoryIds: string[]): Promise<PlaceWithMenu[]> {
    return this.prisma.client.menuCategory.findMany({
      where: { categoryId: { in: categoryIds }, ...bothEndsLive },
      include: {
        menu: { include: { translations: { orderBy: { language: 'asc' } } } },
      },
      orderBy: [{ menu: { sortOrder: 'asc' } }, { menuId: 'asc' }],
    });
  }

  listPlacesOfCategoryInLiveMenus(categoryId: string): Promise<MenuCategory[]> {
    return this.prisma.client.menuCategory.findMany({
      // The category is named by the caller, deleted or not; only its menus must be live.
      where: { categoryId, menu: { deletedAt: null } },
      orderBy: { menuId: 'asc' },
    });
  }

  createPlace(place: {
    menuId: string;
    categoryId: string;
    sortOrder: number;
  }): Promise<MenuCategory> {
    // No partnerId or restaurantId: the scope gives them.
    return this.prisma.client.menuCategory.create({
      data: { ...place, shown: true },
    });
  }

  deletePlace(menuId: string, categoryId: string): Promise<MenuCategory> {
    return this.prisma.client.menuCategory.delete({
      where: { menuId_categoryId: { menuId, categoryId } },
    });
  }

  setSortOrder(
    menuId: string,
    categoryId: string,
    sortOrder: number,
  ): Promise<MenuCategory> {
    return this.prisma.client.menuCategory.update({
      where: { menuId_categoryId: { menuId, categoryId } },
      data: { sortOrder },
    });
  }

  async shiftSortOrders(
    menuId: string,
    range: { from: number; to?: number },
    step: 1 | -1,
  ): Promise<void> {
    // One UPDATE for the whole range, never a row at a time (nest-dev.md, Data Access).
    await this.prisma.client.menuCategory.updateMany({
      where: {
        menuId,
        sortOrder: { gte: range.from, lte: range.to },
        ...bothEndsLive,
      },
      data: { sortOrder: { increment: step } },
    });
  }

  setShown(
    menuId: string,
    categoryId: string,
    shown: boolean,
  ): Promise<MenuCategory> {
    return this.prisma.client.menuCategory.update({
      where: { menuId_categoryId: { menuId, categoryId } },
      data: { shown },
    });
  }

  setTimeWindow(
    menuId: string,
    categoryId: string,
    window: TimeWindow | null,
  ): Promise<MenuCategory> {
    return this.prisma.client.menuCategory.update({
      where: { menuId_categoryId: { menuId, categoryId } },
      data: timeWindowColumns(window),
    });
  }

  async closeGapsLeftByCategory(categoryId: string): Promise<void> {
    // Raw SQL: each menu moves the places after the category's own sort order there — a
    // row compared with another row of its table, which one Prisma statement cannot say
    // (nest-dev.md, Data Access — raw SQL).
    await this.prisma.executeScopedRaw(
      (scope) => Prisma.sql`
        UPDATE menu_categories AS sibling
        SET sort_order = sibling.sort_order - 1, updated_at = now()
        FROM menu_categories AS left_place
        JOIN menus ON menus.id = left_place.menu_id AND menus.deleted_at IS NULL
        WHERE left_place.category_id = ${categoryId}::uuid
          AND left_place.partner_id = ${scope.partnerId}::uuid
          AND left_place.restaurant_id = ${restaurantOf(scope)}::uuid
          AND sibling.partner_id = ${scope.partnerId}::uuid
          AND sibling.restaurant_id = ${restaurantOf(scope)}::uuid
          AND sibling.menu_id = left_place.menu_id
          AND sibling.sort_order > left_place.sort_order
          AND EXISTS (
            SELECT 1 FROM categories
            WHERE categories.id = sibling.category_id AND categories.deleted_at IS NULL
          )`,
    );
  }

  async openGapsForCategory(categoryId: string): Promise<void> {
    // Raw SQL, as above: each menu has its own count and its own sort order to open at.
    // First the place goes no further than one past the places now there.
    await this.prisma.executeScopedRaw(
      (scope) => Prisma.sql`
        UPDATE menu_categories AS returning_place
        SET sort_order = LEAST(
              returning_place.sort_order,
              (SELECT count(*) + 1
               FROM menu_categories AS sibling
               JOIN categories ON categories.id = sibling.category_id
                 AND categories.deleted_at IS NULL
               WHERE sibling.menu_id = returning_place.menu_id
                 AND sibling.partner_id = ${scope.partnerId}::uuid
                 AND sibling.restaurant_id = ${restaurantOf(scope)}::uuid)
            ),
            updated_at = now()
        FROM menus
        WHERE menus.id = returning_place.menu_id AND menus.deleted_at IS NULL
          AND returning_place.category_id = ${categoryId}::uuid
          AND returning_place.partner_id = ${scope.partnerId}::uuid
          AND returning_place.restaurant_id = ${restaurantOf(scope)}::uuid`,
    );
    // Then what stands there and after moves down; the category is still deleted, so
    // its own place is not among them.
    await this.prisma.executeScopedRaw(
      (scope) => Prisma.sql`
        UPDATE menu_categories AS sibling
        SET sort_order = sibling.sort_order + 1, updated_at = now()
        FROM menu_categories AS returning_place
        JOIN menus ON menus.id = returning_place.menu_id AND menus.deleted_at IS NULL
        WHERE returning_place.category_id = ${categoryId}::uuid
          AND returning_place.partner_id = ${scope.partnerId}::uuid
          AND returning_place.restaurant_id = ${restaurantOf(scope)}::uuid
          AND sibling.partner_id = ${scope.partnerId}::uuid
          AND sibling.restaurant_id = ${restaurantOf(scope)}::uuid
          AND sibling.menu_id = returning_place.menu_id
          AND sibling.sort_order >= returning_place.sort_order
          AND EXISTS (
            SELECT 1 FROM categories
            WHERE categories.id = sibling.category_id AND categories.deleted_at IS NULL
          )`,
    );
  }

  async renumberPlacesInMenu(menuId: string): Promise<void> {
    // Raw SQL: every place gets its own new number, `row_number()`, which one Prisma
    // statement cannot give (nest-dev.md, Data Access — raw SQL).
    await this.prisma.executeScopedRaw(
      (scope) => Prisma.sql`
        UPDATE menu_categories AS place
        SET sort_order = numbered.new_sort_order, updated_at = now()
        FROM (
          SELECT sibling.id,
                 row_number() OVER (ORDER BY sibling.sort_order, sibling.id) AS new_sort_order
          FROM menu_categories AS sibling
          JOIN categories ON categories.id = sibling.category_id
            AND categories.deleted_at IS NULL
          WHERE sibling.menu_id = ${menuId}::uuid
            AND sibling.partner_id = ${scope.partnerId}::uuid
            AND sibling.restaurant_id = ${restaurantOf(scope)}::uuid
        ) AS numbered
        WHERE place.id = numbered.id
          AND place.sort_order <> numbered.new_sort_order`,
    );
  }
}
