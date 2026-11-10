import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import { RestaurantService } from '../restaurant/restaurant.service';
import { InvalidCodeError } from './errors/invalid-code.error';
import {
  identityRepositoryToken,
  type IdentityRepository,
} from './identity.repository';
import { hashOneTimeCode } from './one-time-code';
import {
  oneTimeCodeRepositoryToken,
  type OneTimeCodeRepository,
} from './one-time-code.repository';
import { createSecretToken, hashSecretToken } from './secret-token';
import {
  signInRepositoryToken,
  type SignInRepository,
} from './sign-in.repository';
import type { SignedInStaff } from './signed-in-staff.decorator';
import { tokenRepositoryToken, type TokenRepository } from './token.repository';

const millisecondsPerSecond = 1000;

/**
 * A refresh that worked: who is signed in, a new access token, and a new refresh token
 * only when this request was the one that replaced the old (SPEC-0001, FR12).
 */
export type RefreshedSignIn = {
  signedInStaff: SignedInStaff;
  accessToken: string;
  refreshToken?: string;
};

/**
 * The SSO session and a restaurant's tokens (ADR-0019): starting and sliding a session,
 * turning a code into tokens, recognising and refreshing them, and signing out. Split from
 * `AuthService` when it grew too large (ML-0008 review, nest-dev.md Services).
 */
@Injectable()
export class SessionService {
  private readonly sessionLifetimeSeconds: number;
  private readonly accessTokenLifetimeSeconds: number;
  private readonly refreshReuseGraceSeconds: number;

  constructor(
    @Inject(identityRepositoryToken)
    private readonly identities: IdentityRepository,
    @Inject(oneTimeCodeRepositoryToken)
    private readonly oneTimeCodes: OneTimeCodeRepository,
    @Inject(signInRepositoryToken)
    private readonly signIns: SignInRepository,
    @Inject(tokenRepositoryToken)
    private readonly tokens: TokenRepository,
    private readonly restaurantService: RestaurantService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
    configService: ConfigService,
  ) {
    const numberSetting = (name: string) =>
      Number(configService.getOrThrow<string>(name));
    this.sessionLifetimeSeconds = numberSetting('SESSION_LIFETIME_SECONDS');
    this.accessTokenLifetimeSeconds = numberSetting(
      'ACCESS_TOKEN_LIFETIME_SECONDS',
    );
    this.refreshReuseGraceSeconds = numberSetting(
      'REFRESH_REUSE_GRACE_SECONDS',
    );
  }

  /** A new SSO session for the identity, and the token of its cookie (ADR-0019). */
  async startSession(
    identityId: string,
    now: Date,
  ): Promise<{ signInId: string; ssoToken: string }> {
    const signIn = await this.signIns.createSignIn({
      identityId,
      expiresAt: this.sessionEndFrom(now),
    });
    const { secret, secretHash } = createSecretToken();
    // No expiry of its own: it works while its session does.
    await this.tokens.createToken({
      signInId: signIn.id,
      kind: 'sso',
      tokenHash: secretHash,
      expiresAt: null,
    });
    return { signInId: signIn.id, ssoToken: secret };
  }

  /** The live session an `sso` token belongs to, and its identity, or null. */
  async findLiveSessionOfSsoToken(
    ssoToken: string,
    now: Date,
  ): Promise<{ signInId: string; identityId: string } | null> {
    const token = await this.tokens.findUsableToken(
      hashSecretToken(ssoToken),
      'sso',
      now,
    );
    const signIn = token
      ? await this.signIns.findLiveSignIn(token.signInId, now)
      : null;
    return token && signIn
      ? { signInId: token.signInId, identityId: signIn.identityId }
      : null;
  }

  /** Moves a live session's end 30 days on from `now`; false when it is no longer live. */
  slideSession(signInId: string, now: Date): Promise<boolean> {
    return this.signIns.slideSignIn(signInId, now, this.sessionEndFrom(now));
  }

  /**
   * Turns a one-time code into the restaurant's tokens (SPEC-0001, FR10): the code is
   * used up — once, here, unexpired — and its SSO session must be alive; the access and
   * refresh tokens belong to that session, with no new one (ADR-0019). The code is used
   * before its session is checked, because a repository reads its own table only; a code
   * lost to an ended session could not have signed anyone in.
   */
  async exchange(
    code: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const restaurantId = this.scopeContext.currentScope()?.restaurantId;
    if (!restaurantId) {
      // Public on a restaurant's address only; reaching here without one is a bug.
      throw new Error('A code is exchanged only with a restaurant in scope');
    }
    const now = new Date();
    const consumedCode = await this.oneTimeCodes.consumeOneTimeCode(
      hashOneTimeCode(code),
      restaurantId,
      now,
    );
    const signIn = consumedCode
      ? await this.signIns.findLiveSignIn(consumedCode.signInId, now)
      : null;
    if (!consumedCode || !signIn) {
      throw new InvalidCodeError();
    }

    const accessToken = createSecretToken();
    const refreshToken = createSecretToken();
    await this.transaction.run(async () => {
      await this.tokens.createToken({
        signInId: consumedCode.signInId,
        kind: 'access',
        tokenHash: accessToken.secretHash,
        expiresAt: new Date(
          now.getTime() +
            this.accessTokenLifetimeSeconds * millisecondsPerSecond,
        ),
      });
      // No expiry of its own: it works while its session does (ADR-0019).
      await this.tokens.createToken({
        signInId: consumedCode.signInId,
        kind: 'refresh',
        tokenHash: refreshToken.secretHash,
        expiresAt: null,
      });
    });
    return {
      accessToken: accessToken.secret,
      refreshToken: refreshToken.secret,
    };
  }

  /**
   * Who an access token signs in: a usable token of a live SSO session, or null
   * (ADR-0017). Whether they have access here is `rbac`'s to say.
   */
  async findSignedInStaff(
    accessToken: string | undefined,
  ): Promise<SignedInStaff | null> {
    if (!accessToken) {
      return null;
    }
    const now = new Date();
    const token = await this.tokens.findUsableToken(
      hashSecretToken(accessToken),
      'access',
      now,
    );
    const signIn = token
      ? await this.signIns.findLiveSignIn(token.signInId, now)
      : null;
    return token && signIn
      ? { identityId: signIn.identityId, signInId: token.signInId }
      : null;
  }

  /**
   * A new access token — and refresh token — from a refresh token of a live session, the
   * session slid 30 days (SPEC-0001, FR12). A refresh token replaced within the grace
   * window comes from the same browser — several requests left one page at once — and
   * gets only an access token. Replaced longer ago, it is a copy: the whole session is
   * revoked. Null when it signs nobody in.
   */
  async refreshTokens(
    refreshToken: string | undefined,
  ): Promise<RefreshedSignIn | null> {
    if (!refreshToken) {
      return null;
    }
    const now = new Date();
    const token = await this.tokens.findRefreshToken(
      hashSecretToken(refreshToken),
    );
    const signIn = token
      ? await this.signIns.findLiveSignIn(token.signInId, now)
      : null;
    if (!token || !signIn) {
      return null;
    }
    const signedInStaff = {
      identityId: signIn.identityId,
      signInId: token.signInId,
    };
    if (
      token.replacedAt &&
      now.getTime() - token.replacedAt.getTime() >
        this.refreshReuseGraceSeconds * millisecondsPerSecond
    ) {
      await this.signIns.revokeSignIn(token.signInId, now);
      return null;
    }

    return this.transaction.run(async () => {
      // Of requests racing with this token, only one replaces it; the others are late.
      const replacedHere =
        !token.replacedAt && (await this.tokens.replaceToken(token.id, now));
      const accessToken = createSecretToken();
      await this.tokens.createToken({
        signInId: token.signInId,
        kind: 'access',
        tokenHash: accessToken.secretHash,
        expiresAt: new Date(
          now.getTime() +
            this.accessTokenLifetimeSeconds * millisecondsPerSecond,
        ),
      });
      await this.signIns.slideSignIn(
        token.signInId,
        now,
        this.sessionEndFrom(now),
      );
      if (!replacedHere) {
        return { signedInStaff, accessToken: accessToken.secret };
      }
      const newRefreshToken = createSecretToken();
      await this.tokens.createToken({
        signInId: token.signInId,
        kind: 'refresh',
        tokenHash: newRefreshToken.secretHash,
        expiresAt: null,
      });
      return {
        signedInStaff,
        accessToken: accessToken.secret,
        refreshToken: newRefreshToken.secret,
      };
    });
  }

  /**
   * Signs the person out everywhere (SPEC-0001, FR16): every SSO session of the identity
   * is revoked, and with them every token, at every restaurant, on every device.
   */
  async signOut(signedInStaff: SignedInStaff): Promise<void> {
    await this.signIns.revokeSignInsOfIdentity(
      signedInStaff.identityId,
      new Date(),
    );
  }

  /** The signed-in person's email and the restaurant in scope (SPEC-0001, FR14). */
  async findSession(
    signedInStaff: SignedInStaff,
  ): Promise<{ email: string; restaurant: { name: string } }> {
    const restaurantId = this.scopeContext.currentScope()?.restaurantId;
    const email = await this.identities.findEmailById(signedInStaff.identityId);
    const restaurantName = restaurantId
      ? await this.restaurantService.findRestaurantName(restaurantId)
      : null;
    if (!email || !restaurantName) {
      // The guard found both a moment ago; missing now is a bug.
      throw new Error('The signed-in person or their restaurant is gone');
    }
    return { email, restaurant: { name: restaurantName } };
  }

  private sessionEndFrom(now: Date): Date {
    return new Date(
      now.getTime() + this.sessionLifetimeSeconds * millisecondsPerSecond,
    );
  }
}
