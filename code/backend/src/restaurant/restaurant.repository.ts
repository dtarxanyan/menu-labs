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
}

export const restaurantRepositoryToken = Symbol('RestaurantRepository');
