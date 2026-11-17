import type { Language, Restaurant } from '../generated/prisma/client';

/** What the menus need of their restaurant (SPEC-0002, FR1, FR7, FR8, FR11). */
export type RestaurantSettings = {
  name: string;
  language: Language;
  published: boolean;
  /** IANA name, such as `Asia/Yerevan`: the time windows are counted in it. */
  timeZone: string;
  /** ISO 4217 code, such as `AMD`: the prices are in it. */
  currency: string;
};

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

  /**
   * The company of the restaurant `restaurantId`, if the current scope may see it, or
   * null.
   */
  findCompanyIdOfRestaurant(restaurantId: string): Promise<string | null>;

  /** The name of the restaurant `restaurantId`, if the current scope may see it, or null. */
  findRestaurantName(restaurantId: string): Promise<string | null>;

  /**
   * The name, language, "published" flag, time zone and currency of the restaurant
   * `restaurantId`, if the current scope may see it, or null.
   */
  findRestaurantSettings(
    restaurantId: string,
  ): Promise<RestaurantSettings | null>;

  /** The whole row of the restaurant `restaurantId`, if the current scope may see it. */
  findRestaurant(restaurantId: string): Promise<Restaurant | null>;

  /** Publishes or unpublishes the restaurant `restaurantId`. */
  setPublished(restaurantId: string, published: boolean): Promise<Restaurant>;

  /**
   * The restaurants of `companyId` the current scope may see, oldest first. With only a
   * partner in scope, all of them.
   */
  listRestaurantsOfCompany(
    companyId: string,
  ): Promise<{ id: string; slug: string }[]>;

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
    timeZone: string;
    currency: string;
    language: Language;
    published: boolean;
  }): Promise<{ id: string; slug: string }>;
}

export const restaurantRepositoryToken = Symbol('RestaurantRepository');
