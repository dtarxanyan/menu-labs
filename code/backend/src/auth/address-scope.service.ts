import { Injectable } from '@nestjs/common';
import {
  ScopeContextService,
  type Scope,
} from '../database/scope-context.service';
import { PagesService } from '../pages/pages.service';
import { RestaurantService } from '../restaurant/restaurant.service';
import type { AddressKind } from './public-endpoint';

/** An address's scope, and which kind of address it is. */
export type ResolvedRequestAddress = { scope: Scope; addressKind: AddressKind };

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

  /**
   * The scope `requestHost` belongs to, or null when it names nothing — an address under
   * a partner's domain that names no restaurant included.
   */
  async resolveScope(requestHost: string): Promise<Scope | null> {
    const resolved = await this.resolveRequestAddress(requestHost);
    return resolved?.addressKind === 'unknownRestaurantAddress'
      ? null
      : (resolved?.scope ?? null);
  }

  /**
   * The scope `requestHost` belongs to and its kind, or null when it belongs to no
   * partner. An address under a partner's domain that names no restaurant gets the
   * partner's scope alone, kept apart from the partner's domain itself (ML-0018 planning).
   */
  async resolveRequestAddress(
    requestHost: string,
  ): Promise<ResolvedRequestAddress | null> {
    const address = await this.pagesService.resolveAddress(requestHost);
    if (!address) {
      return null;
    }
    const partnerScope = { partnerId: address.partnerId };
    if (!address.restaurantSlug) {
      return { scope: partnerScope, addressKind: 'partnerDomain' };
    }
    // A slug is unique only within its partner, so it is looked up in that partner alone.
    const restaurantSlug = address.restaurantSlug;
    const restaurantId = await this.scopeContext.runWithScope(
      partnerScope,
      () => this.restaurantService.findRestaurantIdBySlug(restaurantSlug),
    );
    return restaurantId
      ? {
          scope: { ...partnerScope, restaurantId },
          addressKind: 'restaurantAddress',
        }
      : { scope: partnerScope, addressKind: 'unknownRestaurantAddress' };
  }
}
