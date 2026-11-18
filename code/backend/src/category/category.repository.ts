import type { TimeWindow } from '../common/time-of-day';
import type { Category, CategoryTranslation } from '../generated/prisma/client';

/** A category with the texts of every language filled in. */
export type CategoryWithTranslations = Category & {
  translations: CategoryTranslation[];
};

export interface CategoryRepository {
  /**
   * The category `categoryId` of the restaurant in scope with its texts, or null when it
   * is not there or is deleted.
   */
  findCategory(categoryId: string): Promise<CategoryWithTranslations | null>;

  /** The categories not deleted of the restaurant in scope, the oldest first. */
  listCategories(): Promise<CategoryWithTranslations[]>;

  /** The deleted categories of the restaurant in scope, the last deleted first. */
  listDeletedCategories(): Promise<CategoryWithTranslations[]>;

  /** The deleted category `categoryId` of the restaurant in scope, or null. */
  findDeletedCategory(categoryId: string): Promise<Category | null>;

  /** A new category in the restaurant in scope, with no texts and no window yet. */
  createCategory(category: { shown: boolean }): Promise<Category>;

  /** Shows the category to guests, or hides it in every menu (SPEC-0002, FR10). */
  setShown(categoryId: string, shown: boolean): Promise<Category>;

  /** Sets the category's own time window, or clears it with null (SPEC-0002, FR11). */
  setTimeWindow(
    categoryId: string,
    window: TimeWindow | null,
  ): Promise<Category>;

  /** Points the category at its photo (SPEC-0002, FR5, FR12). */
  setImage(categoryId: string, imageId: string): Promise<Category>;

  /** Marks the category deleted; its places in menus are left as they are. */
  deleteCategory(categoryId: string): Promise<Category>;

  /** Brings a deleted category back. */
  restoreCategory(categoryId: string): Promise<Category>;
}

export const categoryRepositoryToken = Symbol('CategoryRepository');
