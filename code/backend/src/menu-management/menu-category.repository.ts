import type { TimeWindow } from '../common/time-of-day';
import type {
  Category,
  CategoryTranslation,
  Dish,
  DishCategory,
  DishTranslation,
  Menu,
  MenuCategory,
  MenuTranslation,
} from '../generated/prisma/client';

/** A category's place, with its menu and the menu's texts — to name the menu as a link. */
export type PlaceWithMenu = MenuCategory & {
  menu: Menu & { translations: MenuTranslation[] };
};

/**
 * A category's place in a menu with all a menu page shows of it: the category, its texts,
 * and its dishes' places in order, each with the dish and its texts.
 */
export type PlaceWithCategoryAndDishes = MenuCategory & {
  category: Category & {
    translations: CategoryTranslation[];
    image: { fileId: string } | null;
    dishPlaces: (DishCategory & {
      dish: Dish & {
        translations: DishTranslation[];
        image: { fileId: string } | null;
      };
    })[];
  };
};

/**
 * The places of categories in menus, `menu_categories` (SPEC-0002, FR9, FR10). A place
 * stays when its menu or its category is deleted, so bringing either back finds it; every
 * method here skips a place whose menu or category is deleted, unless it says otherwise
 * (ML-0016 planning). The soft-delete extension does not see relations, so that filter is
 * written here, once.
 */
export interface MenuCategoryRepository {
  /** The place of `categoryId` in `menuId`, or null — also when either is deleted. */
  findPlace(menuId: string, categoryId: string): Promise<MenuCategory | null>;

  /** The places in each of `menuIds`, in order within each menu. */
  listPlacesInMenus(menuIds: string[]): Promise<MenuCategory[]>;

  /**
   * The places of `menuId` in order, each with its category and the category's dishes in
   * order — deleted categories and dishes left out — and each one's photo file, in one
   * query: what one menu page
   * reads (SPEC-0002, FR14, FR20).
   */
  listForMenu(menuId: string): Promise<PlaceWithCategoryAndDishes[]>;

  /** How many places `menuId` has. */
  countPlacesInMenu(menuId: string): Promise<number>;

  /** The places of each of `categoryIds`, with their menus, the menus in their order. */
  listPlacesOfCategories(categoryIds: string[]): Promise<PlaceWithMenu[]>;

  /**
   * The places of `categoryId` in menus not deleted, the category itself deleted or not
   * — what bringing it back puts back.
   */
  listPlacesOfCategoryInLiveMenus(categoryId: string): Promise<MenuCategory[]>;

  /** A new place: shown there, with no window of its own. */
  createPlace(place: {
    menuId: string;
    categoryId: string;
    sortOrder: number;
  }): Promise<MenuCategory>;

  /** Removes the place — the category taken out of the menu. */
  deletePlace(menuId: string, categoryId: string): Promise<MenuCategory>;

  /** Moves one place to `sortOrder`; the others are moved by `shiftSortOrders`. */
  setSortOrder(
    menuId: string,
    categoryId: string,
    sortOrder: number,
  ): Promise<MenuCategory>;

  /**
   * Moves every place in `menuId` whose sort order is from `from` to `to` (to the end when
   * none) by `step`, in one statement.
   */
  shiftSortOrders(
    menuId: string,
    range: { from: number; to?: number },
    step: 1 | -1,
  ): Promise<void>;

  /** Shows the category in this menu, or hides it there only (FR10). */
  setShown(
    menuId: string,
    categoryId: string,
    shown: boolean,
  ): Promise<MenuCategory>;

  /** Sets the place's own window, or clears it with null (FR10, FR11). */
  setTimeWindow(
    menuId: string,
    categoryId: string,
    window: TimeWindow | null,
  ): Promise<MenuCategory>;

  /**
   * In every menu not deleted where the category stands, moves the places after it up by
   * one. Called once the category is marked deleted, so its own places stay as they are.
   */
  closeGapsLeftByCategory(categoryId: string): Promise<void>;

  /**
   * In every menu not deleted where the category stands, puts its place back at its old
   * sort order — or last, when fewer are left — and moves the places from there down by
   * one. Called while the category is still deleted.
   */
  openGapsForCategory(categoryId: string): Promise<void>;

  /** Numbers the places of `menuId` 1, 2, 3… again in their order, closing any gap. */
  renumberPlacesInMenu(menuId: string): Promise<void>;
}

export const menuCategoryRepositoryToken = Symbol('MenuCategoryRepository');
