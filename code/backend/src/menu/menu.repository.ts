import type { Menu, MenuTranslation } from '../generated/prisma/client';

/** A menu with the texts of every language filled in. */
export type MenuWithTranslations = Menu & { translations: MenuTranslation[] };

export interface MenuRepository {
  /**
   * The menu `menuId` of the restaurant in scope with its texts, or null when it is not
   * there or is deleted.
   */
  findMenu(menuId: string): Promise<MenuWithTranslations | null>;

  /**
   * The menus of the restaurant in scope in their order, with their texts — deleted
   * ones left out, and unpublished ones too when `onlyPublished`.
   */
  listMenus(filter: {
    onlyPublished: boolean;
  }): Promise<MenuWithTranslations[]>;

  /** The deleted menus of the restaurant in scope, the last deleted first. */
  listDeletedMenus(): Promise<MenuWithTranslations[]>;

  /** The deleted menu `menuId` of the restaurant in scope, or null. */
  findDeletedMenu(menuId: string): Promise<Menu | null>;

  /** How many menus the restaurant in scope has, not counting deleted ones. */
  countMenus(): Promise<number>;

  /**
   * Which of `slugs` a menu of the restaurant in scope already has — a deleted menu's
   * too, which keeps its slug (SPEC-0002, FR24).
   */
  listTakenSlugs(slugs: string[]): Promise<string[]>;

  /**
   * A new menu in the restaurant in scope, with no texts yet. Throws
   * `MenuAddressTakenError` when the restaurant already has `slug`.
   */
  createMenu(menu: {
    slug: string;
    published: boolean;
    position: number;
  }): Promise<Menu>;

  /** Moves one menu to `position`; the others are moved by `shiftPositions`. */
  setPosition(menuId: string, position: number): Promise<Menu>;

  /**
   * Moves every menu not deleted whose position is from `from` to `to` (to the end when
   * none) by `step`, in one statement.
   */
  shiftPositions(
    range: { from: number; to?: number },
    step: 1 | -1,
  ): Promise<void>;

  /** Publishes or unpublishes one menu. */
  setPublished(menuId: string, published: boolean): Promise<Menu>;

  /** Marks the menu deleted; it keeps its position and its slug (SPEC-0002, FR24). */
  deleteMenu(menuId: string): Promise<Menu>;

  /** Brings a deleted menu back at `position`. */
  restoreMenu(menuId: string, position: number): Promise<Menu>;
}

export const menuRepositoryToken = Symbol('MenuRepository');
