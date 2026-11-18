import type { Dish, DishTranslation } from '../generated/prisma/client';

/** A dish with the texts of every language filled in. */
export type DishWithTranslations = Dish & {
  translations: DishTranslation[];
};

export interface DishRepository {
  /**
   * The dish `dishId` of the restaurant in scope with its texts, or null when it is not
   * there or is deleted.
   */
  findDish(dishId: string): Promise<DishWithTranslations | null>;

  /** The dishes not deleted of the restaurant in scope, the oldest first. */
  listDishes(): Promise<DishWithTranslations[]>;

  /** The deleted dishes of the restaurant in scope, the last deleted first. */
  listDeletedDishes(): Promise<DishWithTranslations[]>;

  /** The deleted dish `dishId` of the restaurant in scope, or null. */
  findDeletedDish(dishId: string): Promise<Dish | null>;

  /** A new dish in the restaurant in scope, with no texts yet. */
  createDish(dish: { price: number; shown: boolean }): Promise<Dish>;

  /** Sets the price, in the restaurant's currency (SPEC-0002, FR7). */
  setPrice(dishId: string, price: number): Promise<Dish>;

  /** Shows the dish to guests, or hides it in every category (SPEC-0002, FR10). */
  setShown(dishId: string, shown: boolean): Promise<Dish>;

  /** Points the dish at its photo (SPEC-0002, FR6, FR12). */
  setImage(dishId: string, imageId: string): Promise<Dish>;

  /** Marks the dish deleted; its places in categories are left as they are. */
  deleteDish(dishId: string): Promise<Dish>;

  /** Brings a deleted dish back. */
  restoreDish(dishId: string): Promise<Dish>;
}

export const dishRepositoryToken = Symbol('DishRepository');
