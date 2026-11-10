import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizeHostname } from '../common/hostname';
import { CompanyService } from '../company/company.service';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import { DomainService } from '../domain/domain.service';
import { RbacService } from '../rbac/rbac.service';
import { RestaurantService } from '../restaurant/restaurant.service';
import type { SignInRequest } from './dto/sign-in.request';
import type { SignUpRequest } from './dto/sign-up.request';
import { InvalidCodeError } from './errors/invalid-code.error';
import { TooManyAttemptsError } from './errors/too-many-attempts.error';
import { WrongEmailOrPasswordError } from './errors/wrong-email-or-password.error';
import {
  failedSignInRepositoryToken,
  type FailedSignInRepository,
} from './failed-sign-in.repository';
import {
  identityRepositoryToken,
  type IdentityRepository,
} from './identity.repository';
import { createOneTimeCode, hashOneTimeCode } from './one-time-code';
import {
  oneTimeCodeRepositoryToken,
  type OneTimeCodeRepository,
} from './one-time-code.repository';
import {
  hashPassword,
  throwawayPasswordHash,
  verifyPassword,
} from './password';
import { RedirectAddresses } from './redirect-addresses';
import { createSecretToken, hashSecretToken } from './secret-token';
import {
  signInRepositoryToken,
  type SignInRepository,
} from './sign-in.repository';
import type { SignedInStaff } from './signed-in-staff.decorator';
import { tokenRepositoryToken, type TokenRepository } from './token.repository';

const millisecondsPerSecond = 1000;

/** A restaurant a person is sent to, with the address the redirect is built from. */
type ChosenRestaurant = { id: string; address: string };

/** What a sign-up or sign-in hands back: where to go, and the partner domain's cookie. */
type SignedInAnswer = { redirectUrl: string; ssoToken: string };

/**
 * A refresh that worked: who is signed in, a new access token, and a new refresh token
 * only when this request was the one that replaced the old (SPEC-0001, FR12).
 */
export type RefreshedSignIn = {
  signedInStaff: SignedInStaff;
  accessToken: string;
  refreshToken?: string;
};

@Injectable()
export class AuthService {
  private readonly oneTimeCodeLifetimeSeconds: number;
  private readonly sessionLifetimeSeconds: number;
  private readonly accessTokenLifetimeSeconds: number;
  private readonly signInFailureLimit: number;
  private readonly signInBlockSeconds: number;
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
    @Inject(failedSignInRepositoryToken)
    private readonly failedSignIns: FailedSignInRepository,
    private readonly companyService: CompanyService,
    private readonly restaurantService: RestaurantService,
    private readonly rbacService: RbacService,
    private readonly domainService: DomainService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
    private readonly redirectAddresses: RedirectAddresses,
    configService: ConfigService,
  ) {
    const numberSetting = (name: string) =>
      Number(configService.getOrThrow<string>(name));
    this.oneTimeCodeLifetimeSeconds = numberSetting(
      'ONE_TIME_CODE_LIFETIME_SECONDS',
    );
    this.sessionLifetimeSeconds = numberSetting('SESSION_LIFETIME_SECONDS');
    this.accessTokenLifetimeSeconds = numberSetting(
      'ACCESS_TOKEN_LIFETIME_SECONDS',
    );
    this.signInFailureLimit = numberSetting('SIGN_IN_FAILURE_LIMIT');
    this.signInBlockSeconds = numberSetting('SIGN_IN_BLOCK_SECONDS');
    this.refreshReuseGraceSeconds = numberSetting(
      'REFRESH_REUSE_GRACE_SECONDS',
    );
  }

  /**
   * Signs a restaurant up under the partner whose domain the request came to: its
   * identity, a company named after the restaurant, the restaurant in it, and the
   * company's Owner, all or nothing (SPEC-0001, FR5; ADR-0018). The new Owner is signed in
   * at once — an SSO session — and is sent to the restaurant's admin with a one-time code
   * of that session (FR6, FR21).
   */
  async signUp(
    signUpRequest: SignUpRequest,
    partnerHost: string,
  ): Promise<SignedInAnswer> {
    const partnerId = this.partnerInScope();
    // Before the transaction, so it stays short: hashing takes the longest.
    const passwordHash = await hashPassword(signUpRequest.password);
    const now = new Date();

    const { restaurant, ssoToken, code } = await this.transaction.run(
      async () => {
        const identity = await this.identities.createIdentity({
          email: signUpRequest.email,
          passwordHash,
        });
        // The partner alone, never a restaurant: the new one is not in any scope yet.
        const newRestaurant = await this.scopeContext.runWithScope(
          { partnerId },
          async () => {
            const company = await this.companyService.createCompany(
              signUpRequest.restaurantName,
            );
            const createdRestaurant =
              await this.restaurantService.createRestaurant(
                signUpRequest.restaurantName,
                company.id,
              );
            // Company-level, so the Owner reaches every restaurant the company will have.
            await this.rbacService.assignCompanyOwner(identity.id, company.id);
            return createdRestaurant;
          },
        );
        const session = await this.startSession(identity.id, now);
        const newCode = await this.issueCode(
          identity.id,
          session.signInId,
          newRestaurant.id,
          now,
        );
        return {
          restaurant: newRestaurant,
          ssoToken: session.ssoToken,
          code: newCode,
        };
      },
    );

    return {
      redirectUrl: this.redirectAddresses.restaurantAdmin(
        `${restaurant.slug}.${partnerHost}`,
        code,
      ),
      ssoToken,
    };
  }

  /**
   * Signs a company's people in on its partner's domain (ADR-0019; SPEC-0001, FR7–FR9):
   * an SSO session, and the address of the restaurant to go to with a one-time code —
   * the one asked for when it is theirs, otherwise their company's only or oldest one.
   */
  async signIn(
    signInRequest: SignInRequest,
    partnerHost: string,
  ): Promise<SignedInAnswer> {
    const partnerId = this.partnerInScope();
    const { email } = signInRequest;
    const now = new Date();

    // Checked before the password, so a blocked email learns nothing from trying.
    const blockedUntil = await this.failedSignIns.findBlockedUntil(email);
    if (blockedUntil && blockedUntil > now) {
      throw new TooManyAttemptsError();
    }

    const identity = await this.identities.findIdentityByEmail(email);
    // An unknown email is still checked, against a hash nobody's password matches, so it
    // takes as long as a wrong password and does not show the email is not registered.
    const passwordMatches = await verifyPassword(
      signInRequest.password,
      identity?.passwordHash ?? throwawayPasswordHash,
    );
    const companyId =
      identity && passwordMatches
        ? await this.rbacService.findCompanyOfCompanyLevelAssignment(
            identity.id,
          )
        : null;
    const restaurants = companyId
      ? await this.restaurantService.listRestaurantsOfCompany(companyId)
      : [];
    // Only company-level people sign in here; anyone else gets the same answer as a wrong
    // password (ADR-0019; SPEC-0001, FR8).
    if (!identity || restaurants.length === 0) {
      await this.countFailedSignIn(email, now);
      throw new WrongEmailOrPasswordError();
    }
    await this.failedSignIns.clearFailures(email);

    const requestedRestaurant = signInRequest.restaurant
      ? await this.resolveRestaurantOfPartner(
          signInRequest.restaurant,
          partnerId,
        )
      : null;
    const restaurant = this.chooseAmong(
      restaurants,
      requestedRestaurant,
      partnerHost,
    );
    const { ssoToken, code } = await this.transaction.run(async () => {
      const session = await this.startSession(identity.id, now);
      const newCode = await this.issueCode(
        identity.id,
        session.signInId,
        restaurant.id,
        now,
      );
      return { ssoToken: session.ssoToken, code: newCode };
    });

    return {
      redirectUrl: this.redirectAddresses.restaurantAdmin(
        restaurant.address,
        code,
      ),
      ssoToken,
    };
  }

  /**
   * The partner's SSO endpoint (ADR-0019; SPEC-0001, FR22): with a live SSO session of a
   * company's person, slides the session and sends them to a restaurant with a code —
   * the one asked for when it is theirs, otherwise their company's only or oldest one.
   * Without one, sends them to the partner's sign-in page, carrying the restaurant asked
   * for when it is one of this partner's. Answers the cookie to set again when the
   * session slid.
   */
  async sso(
    ssoToken: string | undefined,
    requestedAddress: string | undefined,
    partnerHost: string,
  ): Promise<{ url: string; ssoToken?: string }> {
    const partnerId = this.partnerInScope();
    const now = new Date();
    const requestedRestaurant = requestedAddress
      ? await this.resolveRestaurantOfPartner(requestedAddress, partnerId)
      : null;
    const toSignIn = {
      url: this.redirectAddresses.partnerSignIn(
        partnerHost,
        requestedRestaurant?.address,
      ),
    };

    const token = ssoToken
      ? await this.tokens.findUsableToken(hashSecretToken(ssoToken), 'sso', now)
      : null;
    const signIn = token
      ? await this.signIns.findLiveSignIn(token.signInId, now)
      : null;
    if (!token || !signIn) {
      return toSignIn;
    }
    // Only a company's people have a session here; anyone else counts as signed out.
    const companyId =
      await this.rbacService.findCompanyOfCompanyLevelAssignment(
        signIn.identityId,
      );
    const restaurants = companyId
      ? await this.restaurantService.listRestaurantsOfCompany(companyId)
      : [];
    if (restaurants.length === 0) {
      return toSignIn;
    }

    const restaurant = this.chooseAmong(
      restaurants,
      requestedRestaurant,
      partnerHost,
    );
    const code = await this.transaction.run(async () => {
      const slid = await this.signIns.slideSignIn(
        token.signInId,
        now,
        this.sessionEndFrom(now),
      );
      // Revoked or ended between the check and now: signed out after all.
      return slid
        ? this.issueCode(signIn.identityId, token.signInId, restaurant.id, now)
        : null;
    });
    if (!code) {
      return toSignIn;
    }
    return {
      url: this.redirectAddresses.restaurantAdmin(restaurant.address, code),
      ssoToken,
    };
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

  /**
   * The partner's SSO endpoint, carrying this restaurant's address — where its admin
   * sends someone who is not signed in (SPEC-0001, FR15).
   */
  async findSignInAddress(
    restaurantHost: string,
  ): Promise<{ signInUrl: string }> {
    const partnerAddress = await this.domainService.findPartnerAddress(
      this.partnerInScope(),
    );
    return {
      signInUrl: this.redirectAddresses.partnerSso(
        partnerAddress,
        restaurantHost,
      ),
    };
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

  private partnerInScope(): string {
    const partnerId = this.scopeContext.currentScope()?.partnerId;
    if (!partnerId) {
      // The middleware gives every request a scope; reaching here without one is a bug.
      throw new Error('Signing up or in needs the partner in scope');
    }
    return partnerId;
  }

  // The limit sets the block and starts the count again (SPEC-0001, FR9).
  private async countFailedSignIn(email: string, now: Date): Promise<void> {
    const failureCount = await this.failedSignIns.countFailure(email);
    if (failureCount >= this.signInFailureLimit) {
      await this.failedSignIns.blockEmail(
        email,
        new Date(
          now.getTime() + this.signInBlockSeconds * millisecondsPerSecond,
        ),
      );
    }
  }

  /**
   * The restaurant an address names, with that address as resolved — lower case, no
   * port — when it is a restaurant of this partner; otherwise null. The string as it came
   * is never used again (ADR-0019).
   */
  private async resolveRestaurantOfPartner(
    requestedAddress: string,
    partnerId: string,
  ): Promise<ChosenRestaurant | null> {
    const requestedScope =
      await this.domainService.resolveScope(requestedAddress);
    if (
      requestedScope?.partnerId !== partnerId ||
      !requestedScope.restaurantId
    ) {
      return null;
    }
    return {
      id: requestedScope.restaurantId,
      address: normalizeHostname(requestedAddress),
    };
  }

  /**
   * The restaurant asked for when it is one of these — the person's company's — and
   * otherwise the oldest of them, until the restaurant list on the partner's domain
   * exists (ADR-0019).
   */
  private chooseAmong(
    restaurants: { id: string; slug: string }[],
    requestedRestaurant: ChosenRestaurant | null,
    partnerHost: string,
  ): ChosenRestaurant {
    if (
      requestedRestaurant &&
      restaurants.some((restaurant) => restaurant.id === requestedRestaurant.id)
    ) {
      return requestedRestaurant;
    }
    const [oldestRestaurant] = restaurants;
    return {
      id: oldestRestaurant.id,
      address: `${oldestRestaurant.slug}.${partnerHost}`,
    };
  }

  private sessionEndFrom(now: Date): Date {
    return new Date(
      now.getTime() + this.sessionLifetimeSeconds * millisecondsPerSecond,
    );
  }

  /** A new SSO session for the identity, and the token of its cookie (ADR-0019). */
  private async startSession(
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

  /** A one-time code that carries the identity into its session at the restaurant. */
  private async issueCode(
    identityId: string,
    signInId: string,
    restaurantId: string,
    now: Date,
  ): Promise<string> {
    const { code, codeHash } = createOneTimeCode();
    await this.oneTimeCodes.createOneTimeCode({
      codeHash,
      identityId,
      restaurantId,
      signInId,
      expiresAt: new Date(
        now.getTime() + this.oneTimeCodeLifetimeSeconds * millisecondsPerSecond,
      ),
    });
    return code;
  }
}
