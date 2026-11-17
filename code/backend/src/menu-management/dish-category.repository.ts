import type {
  Category,
  CategoryTranslation,
  DishCategory,
} from '../generated/prisma/client';

/** A dish's place, with its category and the category's texts — to name the category. */
export type PlaceWithCategory = DishCategory & {
  category: Category & { translations: CategoryTranslation[] };
};

/**
 * The places of dishes in categories, `dish_categories` (SPEC-0002, FR9). A place stays
 * when its dish or its category is deleted, so bringing either back finds it; every
 * method here skips a place whose dish or category is deleted, unless it says otherwise
 * (ML-0016 planning). The soft-delete extension does not see relations, so that filter is
 * written here, once.
 */
export interface DishCategoryRepository {
  /** The place of `dishId` in `categoryId`, or null — also when either is deleted. */
  findPlace(categoryId: string, dishId: string): Promise<DishCategory | null>;

  /** The places in each of `categoryIds`, in order within each category. */
  listPlacesInCategories(categoryIds: string[]): Promise<DishCategory[]>;

  /** How many places `categoryId` has. */
  countPlacesInCategory(categoryId: string): Promise<number>;

  /** The places of each of `dishIds`, with their categories, the oldest category first. */
  listPlacesOfDishes(dishIds: string[]): Promise<PlaceWithCategory[]>;

  /**
   * The places of `dishId` in categories not deleted, the dish itself deleted or not —
   * what bringing it back puts back.
   */
  listPlacesOfDishInLiveCategories(dishId: string): Promise<DishCategory[]>;

  /** A new place. */
  createPlace(place: {
    categoryId: string;
    dishId: string;
    sortOrder: number;
  }): Promise<DishCategory>;

  /** Removes the place — the dish taken out of the category. */
  deletePlace(categoryId: string, dishId: string): Promise<DishCategory>;

  /** Moves one place to `sortOrder`; the others are moved by `shiftSortOrders`. */
  setSortOrder(
    categoryId: string,
    dishId: string,
    sortOrder: number,
  ): Promise<DishCategory>;

  /**
   * Moves every place in `categoryId` whose sort order is from `from` to `to` (to the end
   * when none) by `step`, in one statement.
   */
  shiftSortOrders(
    categoryId: string,
    range: { from: number; to?: number },
    step: 1 | -1,
  ): Promise<void>;

  /**
   * In every category not deleted where the dish stands, moves the places after it up by
   * one. Called once the dish is marked deleted, so its own places stay as they are.
   */
  closeGapsLeftByDish(dishId: string): Promise<void>;

  /**
   * In every category not deleted where the dish stands, puts its place back at its old
   * sort order — or last, when fewer are left — and moves the places from there down by
   * one. Called while the dish is still deleted.
   */
  openGapsForDish(dishId: string): Promise<void>;

  /** Numbers the places of `categoryId` 1, 2, 3… again in their order, closing any gap. */
  renumberPlacesInCategory(categoryId: string): Promise<void>;
}

export const dishCategoryRepositoryToken = Symbol('DishCategoryRepository');
