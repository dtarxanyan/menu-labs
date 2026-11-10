export interface OneTimeCodeRepository {
  /**
   * Stores a code's hash, for one identity at one restaurant, issued from one SSO
   * session, until `expiresAt`.
   */
  createOneTimeCode(oneTimeCode: {
    codeHash: string;
    identityId: string;
    restaurantId: string;
    signInId: string;
    expiresAt: Date;
  }): Promise<void>;

  /**
   * Uses up the code with `codeHash` for `restaurantId`, if it is unused and unexpired by
   * `now`, and answers whose it was — in one statement, so it works only once. A code for
   * another restaurant is left as it is.
   */
  consumeOneTimeCode(
    codeHash: string,
    restaurantId: string,
    now: Date,
  ): Promise<{ identityId: string; signInId: string } | null>;
}

export const oneTimeCodeRepositoryToken = Symbol('OneTimeCodeRepository');
