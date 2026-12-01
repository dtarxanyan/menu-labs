import type { ScopeContextService } from '../database/scope-context.service';
import type { RestaurantSettings } from '../restaurant/restaurant.repository';
import type { RestaurantService } from '../restaurant/restaurant.service';

/** The settings of the restaurant in scope — its language, time zone, currency. */
export async function findRestaurantInScope(
  scopeContext: ScopeContextService,
  restaurantService: RestaurantService,
): Promise<RestaurantSettings> {
  const restaurantId = scopeContext.currentScope()?.restaurantId;
  const restaurant = restaurantId
    ? await restaurantService.findRestaurantSettings(restaurantId)
    : null;
  if (!restaurant) {
    // The guard lets a closed staff route through only at a restaurant's address.
    throw new Error('This route needs a restaurant in scope, and none is set');
  }
  return restaurant;
}
