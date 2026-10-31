import type { Restaurant } from '../generated/prisma/client';

export interface RestaurantRepository {
  /**
   * The restaurants the current scope may see: all of the partner's, or only the one
   * restaurant in scope (ADR-0010). Needs a scope.
   */
  listRestaurants(): Promise<Restaurant[]>;
}

export const restaurantRepositoryToken = Symbol('RestaurantRepository');
