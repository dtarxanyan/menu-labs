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
import { createOneTimeCode } from './one-time-code';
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
import { createSecretToken } from './secret-token';
import {
  signInRepositoryToken,
  type SignInRepository,
} from './sign-in.repository';
import { tokenRepositoryToken, type TokenRepository } from './token.repository';

const millisecondsPerSecond = 1000;

/** A restaurant a person is sent to, with the address the redirect is built from. */
type ChosenRestaurant = { id: string; address: string };

/** What a sign-up or sign-in hands back: where to go, and the partner domain's cookie. */
type SignedInAnswer = { redirectUrl: string; ssoToken: string };

@Injectable()
export class AuthService {
  private readonly oneTimeCodeLifetimeSeconds: number;
  private readonly sessionLifetimeSeconds: number;
  private readonly signInFailureLimit: number;
  private readonly signInBlockSeconds: number;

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
    this.signInFailureLimit = numberSetting('SIGN_IN_FAILURE_LIMIT');
    this.signInBlockSeconds = numberSetting('SIGN_IN_BLOCK_SECONDS');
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

    const restaurant = await this.chooseRestaurant(
      restaurants,
      signInRequest.restaurant,
      partnerId,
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
   * The restaurant asked for, when its address resolves to one of these — a restaurant
   * of this partner and of the person's company — and otherwise the oldest of them, until
   * the restaurant list on the partner's domain exists (ADR-0019). The address of one
   * asked for is the resolved, normalized one, never the string as it came.
   */
  private async chooseRestaurant(
    restaurants: { id: string; slug: string }[],
    requestedAddress: string | undefined,
    partnerId: string,
    partnerHost: string,
  ): Promise<ChosenRestaurant> {
    if (requestedAddress) {
      const requestedScope =
        await this.domainService.resolveScope(requestedAddress);
      const requestedRestaurant =
        requestedScope?.partnerId === partnerId
          ? restaurants.find(
              (restaurant) => restaurant.id === requestedScope.restaurantId,
            )
          : undefined;
      if (requestedRestaurant) {
        return {
          id: requestedRestaurant.id,
          address: normalizeHostname(requestedAddress),
        };
      }
    }
    const [oldestRestaurant] = restaurants;
    return {
      id: oldestRestaurant.id,
      address: `${oldestRestaurant.slug}.${partnerHost}`,
    };
  }

  /** A new SSO session for the identity, and the token of its cookie (ADR-0019). */
  private async startSession(
    identityId: string,
    now: Date,
  ): Promise<{ signInId: string; ssoToken: string }> {
    const signIn = await this.signIns.createSignIn({
      identityId,
      expiresAt: new Date(
        now.getTime() + this.sessionLifetimeSeconds * millisecondsPerSecond,
      ),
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
