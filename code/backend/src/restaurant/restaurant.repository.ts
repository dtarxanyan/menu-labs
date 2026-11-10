import type { Restaurant } from '../generated/prisma/client';

export interface RestaurantRepository {
  /**
   * The restaurants the current scope may see: all of the partner's, or only the one
   * restaurant in scope (ADR-0010). Needs a scope.
   */
  listRestaurants(): Promise<Restaurant[]>;

  /**
   * The id of the restaurant with `slug` among those the current scope may see, or null.
   * A slug is unique only within its partner, so this needs a partner in scope.
   */
  findRestaurantIdBySlug(slug: string): Promise<string | null>;

  /** Which of `slugs` the partner in scope already gives a restaurant. */
  listTakenSlugs(slugs: string[]): Promise<string[]>;

  /**
   * A new restaurant in `companyId`, under the partner in scope. Throws
   * `RestaurantAddressTakenError` when the partner already has `slug`.
   */
  createRestaurant(restaurant: {
    name: string;
    slug: string;
    companyId: string;
  }): Promise<{ id: string; slug: string }>;
}

export const restaurantRepositoryToken = Symbol('RestaurantRepository');
