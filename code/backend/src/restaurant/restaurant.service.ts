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
