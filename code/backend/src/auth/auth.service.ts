import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizeHostname } from '../common/hostname';
import { CompanyService } from '../company/company.service';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import { MenuService } from '../menu/menu.service';
import { RbacService } from '../rbac/rbac.service';
import { RestaurantService } from '../restaurant/restaurant.service';
import { AddressScopeService } from './address-scope.service';
import type { PersonHere } from '../rbac/policies';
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
import { PageAddresses } from '../pages/page-addresses';
import { PermissionGate } from './permission-gate';
import { SessionService } from './session.service';

const millisecondsPerSecond = 1000;

/** A restaurant a person is sent to, with the address the redirect is built from. */
type ChosenRestaurant = { id: string; address: string };

/** What a sign-up or sign-in hands back: where to go, and the partner domain's cookie. */
type SignedInAnswer = { redirectUrl: string; ssoToken: string };

/**
 * Who a person is and where they go: sign-up, sign-in on the partner's domain and the
 * SSO endpoint. The session and a restaurant's tokens are `SessionService`'s; the
 * addresses, the `pages` module's.
 */
@Injectable()
export class AuthService {
  private readonly oneTimeCodeLifetimeSeconds: number;
  private readonly signInFailureLimit: number;
  private readonly signInBlockSeconds: number;

  constructor(
    @Inject(identityRepositoryToken)
    private readonly identities: IdentityRepository,
    @Inject(oneTimeCodeRepositoryToken)
    private readonly oneTimeCodes: OneTimeCodeRepository,
    @Inject(failedSignInRepositoryToken)
    private readonly failedSignIns: FailedSignInRepository,
    private readonly companyService: CompanyService,
    private readonly restaurantService: RestaurantService,
    private readonly menuService: MenuService,
    private readonly rbacService: RbacService,
    private readonly addressScope: AddressScopeService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
    private readonly pageAddresses: PageAddresses,
    private readonly sessionService: SessionService,
    private readonly permissionGate: PermissionGate,
    configService: ConfigService,
  ) {
    const numberSetting = (name: string) =>
      Number(configService.getOrThrow<string>(name));
    this.oneTimeCodeLifetimeSeconds = numberSetting(
      'ONE_TIME_CODE_LIFETIME_SECONDS',
    );
    this.signInFailureLimit = numberSetting('SIGN_IN_FAILURE_LIMIT');
    this.signInBlockSeconds = numberSetting('SIGN_IN_BLOCK_SECONDS');
  }

  /**
   * `identityId` at the restaurant in scope, with their permissions there: the
   * restaurant's company from `restaurant`, the roles in it from `rbac` (ADR-0027).
   */
  async findPersonHere(identityId: string): Promise<PersonHere> {
    const restaurantId = this.scopeContext.currentScope()?.restaurantId;
    const companyId = restaurantId
      ? await this.restaurantService.findCompanyIdOfRestaurant(restaurantId)
      : null;
    return this.rbacService.findPersonHere(identityId, companyId);
  }

  /**
   * Every action `identityId` may perform at the restaurant in scope — what their
   * policies allow, checked by the same gate the guard runs (ADR-0022).
   */
  async findAllowedActions(identityId: string): Promise<string[]> {
    return this.permissionGate.allowedActions(
      await this.findPersonHere(identityId),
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
        // Its menus are the restaurant's own, so it is in scope for them (SPEC-0002, FR2).
        await this.scopeContext.runWithScope(
          { partnerId, restaurantId: newRestaurant.id },
          () => this.menuService.createMainMenu(),
        );
        const session = await this.sessionService.startSession(
          identity.id,
          now,
        );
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
      redirectUrl: this.pageAddresses.restaurantAdmin(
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
      const session = await this.sessionService.startSession(identity.id, now);
      const newCode = await this.issueCode(
        identity.id,
        session.signInId,
        restaurant.id,
        now,
      );
      return { ssoToken: session.ssoToken, code: newCode };
    });

    return {
      redirectUrl: this.pageAddresses.restaurantAdmin(restaurant.address, code),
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
      url: this.pageAddresses.partnerSignIn(
        partnerHost,
        requestedRestaurant?.address,
      ),
    };

    const signIn = ssoToken
      ? await this.sessionService.findLiveSessionOfSsoToken(ssoToken, now)
      : null;
    if (!signIn) {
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
      const slid = await this.sessionService.slideSession(signIn.signInId, now);
      // Revoked or ended between the check and now: signed out after all.
      return slid
        ? this.issueCode(signIn.identityId, signIn.signInId, restaurant.id, now)
        : null;
    });
    if (!code) {
      return toSignIn;
    }
    return {
      url: this.pageAddresses.restaurantAdmin(restaurant.address, code),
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
   * The restaurant an address names, with that address as resolved — lower case, no
   * port — when it is a restaurant of this partner; otherwise null. The string as it came
   * is never used again (ADR-0019).
   */
  private async resolveRestaurantOfPartner(
    requestedAddress: string,
    partnerId: string,
  ): Promise<ChosenRestaurant | null> {
    const requestedScope =
      await this.addressScope.resolveScope(requestedAddress);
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
