import type { Guest } from '../generated/prisma/client';

export interface GuestRepository {
  /** The partner's guest whose cookie secret has this hash, or null. */
  findGuestBySecretHash(secretHash: string): Promise<Guest | null>;

  /**
   * A new guest of the partner in scope, with its `public` identity, the hash of its
   * cookie's secret and its first current table (ADR-0033).
   */
  createGuest(guest: {
    identityId: string;
    secretHash: string;
    currentSpotId: string;
  }): Promise<Guest>;

  /** The guest's current table is now `spotId` (SPEC-0003, FR17). */
  setCurrentSpot(guestId: string, spotId: string): Promise<Guest>;

  /** No guest of the partner has `spotId` as current table any more (SPEC-0003, FR9). */
  clearCurrentSpot(spotId: string): Promise<void>;
}

export const guestRepositoryToken = Symbol('GuestRepository');
