import type { Prisma } from '../generated/prisma/client';

/**
 * How each table is scoped — the classes in docs/architecture/data-model.md.
 * - `partner` — the partners table itself: only the partner in scope.
 * - `restaurant` — the restaurants table, self-scoping (ADR-0010): the partner's
 *   restaurants, narrowed to one when a restaurant is in scope.
 * - `partnerOwned` — carries partner_id.
 * - `restaurantOwned` — carries partner_id and restaurant_id; needs a restaurant in scope.
 * - `platform` — read before any partner is known; not scoped (ADR-0012, ADR-0017).
 */
export type ScopeRule =
  'partner' | 'restaurant' | 'partnerOwned' | 'restaurantOwned' | 'platform';

// Typed over every model, so a new model does not compile until it is classified here.
export const scopeRules: Record<Prisma.ModelName, ScopeRule> = {
  Partner: 'partner',
  Domain: 'platform',
  Restaurant: 'restaurant',
  Identity: 'platform',
  RestaurantStaff: 'restaurantOwned',
  OneTimeCode: 'platform',
};
