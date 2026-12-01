import type { Prisma } from '../generated/prisma/client';

/**
 * How each table is scoped — the classes in docs/architecture/data-model.md.
 * - `partner` — the partners table itself: only the partner in scope.
 * - `restaurant` — the restaurants table, self-scoping (ADR-0010): the partner's
 *   restaurants, narrowed to one when a restaurant is in scope.
 * - `partnerOwned` — carries partner_id.
 * - `restaurantOwned` — carries partner_id and restaurant_id; needs a restaurant in scope.
 * - `partnerOwnedNarrowedByRestaurant` — role assignments (ADR-0018): carries partner_id
 *   and a restaurant_id that may be empty, meaning the whole company. The partner's rows,
 *   narrowed to the empty ones and the restaurant's own when a restaurant is in scope.
 * - `platform` — read before any partner is known; not scoped (ADR-0012, ADR-0017).
 */
export type ScopeRule =
  | 'partner'
  | 'restaurant'
  | 'partnerOwned'
  | 'restaurantOwned'
  | 'partnerOwnedNarrowedByRestaurant'
  | 'platform';

// Typed over every model, so a new model does not compile until it is classified here.
export const scopeRules: Record<Prisma.ModelName, ScopeRule> = {
  Partner: 'partner',
  Domain: 'platform',
  Company: 'partnerOwned',
  Restaurant: 'restaurant',
  Identity: 'platform',
  Role: 'platform',
  Permission: 'platform',
  RolePermission: 'platform',
  SignIn: 'platform',
  Token: 'platform',
  FailedSignIn: 'platform',
  RoleAssignment: 'partnerOwnedNarrowedByRestaurant',
  OneTimeCode: 'platform',
  Menu: 'restaurantOwned',
  MenuTranslation: 'restaurantOwned',
  MenuHistory: 'restaurantOwned',
  Category: 'restaurantOwned',
  CategoryTranslation: 'restaurantOwned',
  MenuCategory: 'restaurantOwned',
  Dish: 'restaurantOwned',
  DishTranslation: 'restaurantOwned',
  DishCategory: 'restaurantOwned',
  ComponentVariant: 'restaurantOwned',
  Image: 'restaurantOwned',
  ImageProportion: 'restaurantOwned',
  Guest: 'partnerOwned',
  Area: 'restaurantOwned',
  Spot: 'restaurantOwned',
};

/**
 * The models whose rows are soft-deleted: a delete marks `deletedAt`, and reads and
 * updates skip such rows unless they name `deletedAt` themselves (nest-dev.md,
 * Migrations — soft deletes).
 */
export const softDeletedModels: ReadonlySet<Prisma.ModelName> =
  new Set<Prisma.ModelName>(['Menu', 'Category', 'Dish', 'Spot']);
