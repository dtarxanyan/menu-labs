import { Inject, Injectable } from '@nestjs/common';
import {
  restaurantRepositoryToken,
  type RestaurantRepository,
} from './restaurant.repository';
import { reservedSlugs, slugBase, slugCandidate } from './slug';

// Candidates checked per query; a name taken more than this many times is rare.
const slugCandidatesPerQuery = 20;

@Injectable()
export class RestaurantService {
  constructor(
    @Inject(restaurantRepositoryToken)
    private readonly restaurants: RestaurantRepository,
  ) {}

  /**
   * A new restaurant in `companyId`, under the partner in scope, its slug made from its
   * name (SPEC-0001, FR4). Another sign-up taking the same slug at the same moment makes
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
