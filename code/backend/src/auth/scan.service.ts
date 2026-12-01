import { Inject, Injectable } from '@nestjs/common';
import {
  areaRepositoryToken,
  type AreaRepository,
} from '../area/area.repository';
import { normalizeHostname } from '../common/hostname';
import { findRestaurantInScope } from '../common/restaurant-in-scope';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import type { Spot } from '../generated/prisma/client';
import {
  guestRepositoryToken,
  type GuestRepository,
} from '../guest/guest.repository';
import {
  menuRepositoryToken,
  type MenuRepository,
} from '../menu/menu.repository';
import { PageAddresses } from '../pages/page-addresses';
import { PagesService } from '../pages/pages.service';
import { RestaurantService } from '../restaurant/restaurant.service';
import {
  spotRepositoryToken,
  type SpotRepository,
} from '../spot/spot.repository';
import {
  identityRepositoryToken,
  type IdentityRepository,
} from './identity.repository';
import { createSecretToken, hashSecretToken } from './secret-token';

// What the database lets a table's code be (ML-0027): anything else is no table's, and is
// not looked up.
const spotCodePattern = /^[a-z0-9]{1,16}$/;

/** Where a scan sends the browser, and the cookie of a guest it has just made. */
export type ScanResult = {
  redirectUrl: string;
  newGuest?: { secret: string; partnerDomain: string };
};

/**
 * A table's QR code scanned, and the guest's current table read back (SPEC-0003,
 * FR17–FR20; ADR-0033). No sign-in: the guest is known by the cookie's secret alone.
 */
@Injectable()
export class ScanService {
  constructor(
    @Inject(spotRepositoryToken)
    private readonly spots: SpotRepository,
    @Inject(areaRepositoryToken)
    private readonly areas: AreaRepository,
    @Inject(menuRepositoryToken)
    private readonly menus: MenuRepository,
    @Inject(guestRepositoryToken)
    private readonly guests: GuestRepository,
    @Inject(identityRepositoryToken)
    private readonly identities: IdentityRepository,
    private readonly restaurantService: RestaurantService,
    private readonly pagesService: PagesService,
    private readonly pageAddresses: PageAddresses,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
  ) {}

  /**
   * A live table of this restaurant: the guest found by the cookie, or made with its
   * identity; the table now their current one; and the page to open — the table's own
   * menu if published, else its area's if published, else home (FR17, FR18). Anything
   * else — a wrong code, a deleted table's, an unpublished restaurant — opens home, and
   * makes nothing (FR19; §11).
   */
  async scan(request: {
    code: unknown;
    guestSecret: string | undefined;
    requestHost: string;
  }): Promise<ScanResult> {
    const restaurantAddress = normalizeHostname(request.requestHost);
    const home = {
      redirectUrl: this.pageAddresses.restaurantHome(restaurantAddress),
    };
    const restaurant = await findRestaurantInScope(
      this.scopeContext,
      this.restaurantService,
    );
    if (
      !restaurant.published ||
      typeof request.code !== 'string' ||
      !spotCodePattern.test(request.code)
    ) {
      return home;
    }
    const code = request.code;
    // Before anything is written: a partner whose domain cannot be told must not be left
    // with a guest no cookie points at.
    const partnerDomain = await this.pagesService.findPartnerAddress(
      this.partnerInScope(),
    );

    const scanned = await this.transaction.run(async () => {
      const spot = await this.spots.findSpotByCode(code);
      if (!spot) {
        return null;
      }
      const knownGuest = request.guestSecret
        ? await this.guests.findGuestBySecretHash(
            hashSecretToken(request.guestSecret),
          )
        : null;
      if (knownGuest) {
        await this.guests.setCurrentSpot(knownGuest.id, spot.id);
        return { spot, newGuestSecret: undefined };
      }
      const { secret, secretHash } = createSecretToken();
      const identity = await this.identities.createGuestIdentity();
      await this.guests.createGuest({
        identityId: identity.id,
        secretHash,
        currentSpotId: spot.id,
      });
      return { spot, newGuestSecret: secret };
    });
    if (!scanned) {
      return home;
    }

    const menuSlug = await this.menuToOpen(scanned.spot);
    return {
      redirectUrl: menuSlug
        ? this.pageAddresses.restaurantMenu(restaurantAddress, menuSlug)
        : home.redirectUrl,
      newGuest: scanned.newGuestSecret
        ? { secret: scanned.newGuestSecret, partnerDomain }
        : undefined,
    };
  }

  /**
   * The guest's current table, by its number alone, when it is in this restaurant; none
   * for another restaurant's, a deleted one, or no guest (FR20; §12).
   */
  async currentSpot(
    guestSecret: string | undefined,
  ): Promise<{ number: number } | null> {
    if (!guestSecret) {
      return null;
    }
    const guest = await this.guests.findGuestBySecretHash(
      hashSecretToken(guestSecret),
    );
    if (!guest?.currentSpotId) {
      return null;
    }
    // In this restaurant's scope: another restaurant's table is not found.
    const spot = await this.spots.findSpot(guest.currentSpotId);
    return spot ? { number: spot.number } : null;
  }

  /** The slug of the published menu the table opens, or none for the home page (FR18). */
  private async menuToOpen(spot: Spot): Promise<string | null> {
    const ownMenu = await this.publishedMenuSlug(spot.menuId);
    if (ownMenu || spot.areaId === null) {
      return ownMenu;
    }
    const area = await this.areas.findArea(spot.areaId);
    return this.publishedMenuSlug(area?.menuId ?? null);
  }

  /** A deleted or unpublished menu is skipped (FR18). */
  private async publishedMenuSlug(
    menuId: string | null,
  ): Promise<string | null> {
    if (menuId === null) {
      return null;
    }
    const menu = await this.menus.findMenu(menuId);
    return menu?.published ? menu.slug : null;
  }

  private partnerInScope(): string {
    const partnerId = this.scopeContext.currentScope()?.partnerId;
    if (!partnerId) {
      // The middleware gives every request a scope; reaching here without one is a bug.
      throw new Error('A scan needs the partner in scope');
    }
    return partnerId;
  }
}
