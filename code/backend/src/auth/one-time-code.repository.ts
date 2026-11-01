export interface OneTimeCodeRepository {
  /** Stores a code's hash, for one identity at one restaurant, until `expiresAt`. */
  createOneTimeCode(oneTimeCode: {
    codeHash: string;
    identityId: string;
    restaurantId: string;
    expiresAt: Date;
  }): Promise<void>;
}

export const oneTimeCodeRepositoryToken = Symbol('OneTimeCodeRepository');
