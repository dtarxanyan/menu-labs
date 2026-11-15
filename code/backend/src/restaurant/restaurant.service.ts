import { Inject, Injectable } from '@nestjs/common';
import { slugBase, slugCandidate } from '../common/slug';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import type { Language } from '../generated/prisma/client';
import {
  MenuHistoryService,
  type Editor,
} from '../menu-history/menu-history.service';
import { reservedSlugs } from './reserved-slugs';
import {
  restaurantRepositoryToken,
  type RestaurantRepository,
  type RestaurantSettings,
} from './restaurant.repository';

// Candidates checked per query; a name taken more than this many times is rare.
const slugCandidatesPerQuery = 20;

// What every new restaurant starts with (SPEC-0002, FR1). Nobody can change them yet;
// unpublished, so guests see nothing until the restaurant is ready.
const newRestaurantTimeZone = 'Asia/Yerevan';
const newRestaurantCurrency = 'AMD';
const newRestaurantLanguage: Language = 'hy';
const newRestaurantPublished = false;

@Injectable()
export class RestaurantService {
  constructor(
    @Inject(restaurantRepositoryToken)
    private readonly restaurants: RestaurantRepository,
    private readonly menuHistory: MenuHistoryService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
  ) {}

  /**
   * Shows the restaurant in scope to guests, or hides it: unpublished, its pages answer
   * as an unknown address does (SPEC-0002, FR16, FR22). Kept in the menu's history.
   */
  setPublished(editor: Editor, published: boolean): Promise<void> {
    return this.transaction.run(async () => {
      const restaurantId = this.scopeContext.currentScope()?.restaurantId;
      const before = restaurantId
        ? await this.restaurants.findRestaurant(restaurantId)
        : null;
      if (!before) {
        // The guard lets a closed restaurant route through only at its address.
        throw new Error('No restaurant is in scope');
      }
      if (before.published === published) {
        return;
      }
      const after = await this.restaurants.setPublished(before.id, published);
      await this.menuHistory.record(
        editor,
        { restaurants: [before] },
        { restaurants: [after] },
      );
    });
  }

  /**
   * A new restaurant in `companyId`, under the partner in scope, its slug made from its
   * name (SPEC-0001, FR4), with the settings every new restaurant starts with
   * (SPEC-0002, FR1). Another sign-up taking the same slug at the same moment makes
   * this throw `RestaurantAddressTakenError`; it is not retried (SPEC-0001, §11).
   */
  async createRestaurant(
    restaurantName: string,
    companyId: string,
  ): Promise<{ id: string; slug: string }> {
    const slug = await this.findFreeSlug(slugBase(restaurantName));
    return this.restaurants.createRestaurant({
      name: restaurantName,
      slug,
      companyId,
      timeZone: newRestaurantTimeZone,
      currency: newRestaurantCurrency,
      language: newRestaurantLanguage,
      published: newRestaurantPublished,
    });
  }

  /** The company of the restaurant `restaurantId`, or null when the scope cannot see it. */
  findCompanyIdOfRestaurant(restaurantId: string): Promise<string | null> {
    return this.restaurants.findCompanyIdOfRestaurant(restaurantId);
  }

  /** The name of the restaurant `restaurantId`, or null when the scope cannot see it. */
  findRestaurantName(restaurantId: string): Promise<string | null> {
    return this.restaurants.findRestaurantName(restaurantId);
  }

  /**
   * The name, language and "published" flag of the restaurant `restaurantId`, or null
   * when the scope cannot see it.
   */
  findRestaurantSettings(
    restaurantId: string,
  ): Promise<RestaurantSettings | null> {
    return this.restaurants.findRestaurantSettings(restaurantId);
  }

  /**
   * The restaurants of `companyId`, oldest first — with only a partner in scope, all of
   * them. Sign-in and the SSO endpoint choose among them (SPEC-0001, FR22).
   */
  listRestaurantsOfCompany(
    companyId: string,
  ): Promise<{ id: string; slug: string }[]> {
    return this.restaurants.listRestaurantsOfCompany(companyId);
  }

  private async findFreeSlug(base: string): Promise<string> {
    for (let firstNumber = 1; ; firstNumber += slugCandidatesPerQuery) {
      const candidates = Array.from(
        { length: slugCandidatesPerQuery },
        (_, offset) => slugCandidate(base, firstNumber + offset),
      ).filter((candidate) => !reservedSlugs.has(candidate));
      const takenSlugs = new Set(
        await this.restaurants.listTakenSlugs(candidates),
      );
      const freeSlug = candidates.find(
        (candidate) => !takenSlugs.has(candidate),
      );
      if (freeSlug) {
        return freeSlug;
      }
    }
  }
}
