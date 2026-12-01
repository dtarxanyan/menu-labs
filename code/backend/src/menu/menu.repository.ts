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
   * The menu at `/menu/<slug>` of the restaurant in scope with its texts, or null when
   * there is none or it is deleted — a deleted menu keeps its slug (SPEC-0002, FR16).
   */
  findMenuBySlug(slug: string): Promise<MenuWithTranslations | null>;

  /**
   * The menus of the restaurant in scope in their order, with their texts — deleted
   * ones left out, and unpublished ones too when `onlyPublished`.
   */
  listMenus(filter: {
    onlyPublished: boolean;
  }): Promise<MenuWithTranslations[]>;

  /**
   * The menus `menuIds` of the restaurant in scope with their texts, deleted ones
   * included: a table or an area still names a menu deleted after it was chosen
   * (SPEC-0003, §11). Another restaurant's id finds nothing.
   */
  listMenusByIds(menuIds: string[]): Promise<MenuWithTranslations[]>;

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
    sortOrder: number;
  }): Promise<Menu>;

  /** Moves one menu to `sortOrder`; the others are moved by `shiftSortOrders`. */
  setSortOrder(menuId: string, sortOrder: number): Promise<Menu>;

  /**
   * Moves every menu not deleted whose sort order is from `from` to `to` (to the end when
   * none) by `step`, in one statement.
   */
  shiftSortOrders(
    range: { from: number; to?: number },
    step: 1 | -1,
  ): Promise<void>;

  /** Publishes or unpublishes one menu. */
  setPublished(menuId: string, published: boolean): Promise<Menu>;

  /** Marks the menu deleted; it keeps its sort order and its slug (SPEC-0002, FR24). */
  deleteMenu(menuId: string): Promise<Menu>;

  /** Brings a deleted menu back at `sortOrder`. */
  restoreMenu(menuId: string, sortOrder: number): Promise<Menu>;
}

export const menuRepositoryToken = Symbol('MenuRepository');
