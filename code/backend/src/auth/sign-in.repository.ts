export interface SignInRepository {
  /** A new SSO session for `identityId`, ending at `expiresAt`. Platform-level. */
  createSignIn(signIn: {
    identityId: string;
    expiresAt: Date;
  }): Promise<{ id: string }>;

  /** The session's identity, if it is neither revoked nor ended by `now`. */
  findLiveSignIn(
    signInId: string,
    now: Date,
  ): Promise<{ identityId: string } | null>;

  /**
   * Moves a live session's end to `expiresAt` — the sliding lifetime (ADR-0019). False
   * when the session is no longer live, and then nothing changes.
   */
  slideSignIn(signInId: string, now: Date, expiresAt: Date): Promise<boolean>;

  /** Ends the session at `now`, if it is not revoked yet — a copied refresh token. */
  revokeSignIn(signInId: string, now: Date): Promise<void>;

  /** Ends every session of the identity not revoked yet — signing out everywhere. */
  revokeSignInsOfIdentity(identityId: string, now: Date): Promise<void>;
}

export const signInRepositoryToken = Symbol('SignInRepository');
