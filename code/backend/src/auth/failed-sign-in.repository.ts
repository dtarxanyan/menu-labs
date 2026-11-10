export interface FailedSignInRepository {
  /** Until when sign-in for `email` is blocked, or null. `email` is in lower case. */
  findBlockedUntil(email: string): Promise<Date | null>;

  /**
   * Counts one more failed sign-in for `email` and answers the new count — in one
   * statement, so failures at the same moment are all counted.
   */
  countFailure(email: string): Promise<number>;

  /** Blocks `email` until `blockedUntil`, and starts its count again (SPEC-0001, FR9). */
  blockEmail(email: string, blockedUntil: Date): Promise<void>;

  /** Forgets the failures of `email` — after it signs in. */
  clearFailures(email: string): Promise<void>;
}

export const failedSignInRepositoryToken = Symbol('FailedSignInRepository');
