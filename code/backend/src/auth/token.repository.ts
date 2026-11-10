import type { TokenKind } from '../generated/prisma/client';

export interface TokenRepository {
  /**
   * Stores a token's hash in its SSO session. `expiresAt` only for an access token; the
   * others live as long as their session (ADR-0019).
   */
  createToken(token: {
    signInId: string;
    kind: TokenKind;
    tokenHash: string;
    expiresAt: Date | null;
  }): Promise<void>;

  /**
   * The session of the token of `kind` with `tokenHash`, if it has not expired by `now`
   * and was not replaced. Whether the session itself lives is `SignInRepository`'s to say.
   */
  findUsableToken(
    tokenHash: string,
    kind: TokenKind,
    now: Date,
  ): Promise<{ signInId: string } | null>;

  /**
   * The refresh token with `tokenHash`, replaced or not — whether it was replaced, and
   * when, decides between a late request and a copy (SPEC-0001, FR12).
   */
  findRefreshToken(
    tokenHash: string,
  ): Promise<{ id: string; signInId: string; replacedAt: Date | null } | null>;

  /**
   * Marks the token replaced at `now`, if nothing replaced it yet — one statement, so of
   * requests racing with the same refresh token only one rotates it. True for that one.
   */
  replaceToken(tokenId: string, now: Date): Promise<boolean>;
}

export const tokenRepositoryToken = Symbol('TokenRepository');
