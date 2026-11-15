import { Injectable } from '@nestjs/common';
import {
  ScopeContextService,
  type Scope,
} from '../database/scope-context.service';
import { PagesService } from '../pages/pages.service';
import { RestaurantService } from '../restaurant/restaurant.service';

/**
 * The scope an address gives: its partner, and the restaurant it names (ADR-0016). Put
 * together here, from `pages` (the address) and `restaurant` (the slug), so neither
 * imports the other (ADR-0027).
 */
@Injectable()
export class AddressScopeService {
  constructor(
    private readonly pagesService: PagesService,
    private readonly restaurantService: RestaurantService,
    private readonly scopeContext: ScopeContextService,
  ) {}

  /** The scope `requestHost` belongs to, or null when it names nothing. */
  async resolveScope(requestHost: string): Promise<Scope | null> {
    const address = await this.pagesService.resolveAddress(requestHost);
    if (!address?.restaurantSlug) {
      return address && { partnerId: address.partnerId };
    }
    // A slug is unique only within its partner, so it is looked up in that partner alone.
    const restaurantSlug = address.restaurantSlug;
    const restaurantId = await this.scopeContext.runWithScope(
      { partnerId: address.partnerId },
      () => this.restaurantService.findRestaurantIdBySlug(restaurantSlug),
    );
    return restaurantId ? { partnerId: address.partnerId, restaurantId } : null;
  }
}
