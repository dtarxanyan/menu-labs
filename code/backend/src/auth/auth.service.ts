import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CompanyService } from '../company/company.service';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import { RbacService } from '../rbac/rbac.service';
import { RestaurantService } from '../restaurant/restaurant.service';
import type { SignUpRequest } from './dto/sign-up.request';
import {
  identityRepositoryToken,
  type IdentityRepository,
} from './identity.repository';
import { createOneTimeCode } from './one-time-code';
import {
  oneTimeCodeRepositoryToken,
  type OneTimeCodeRepository,
} from './one-time-code.repository';
import { hashPassword } from './password';
import { RedirectAddresses } from './redirect-addresses';
import {
  signInRepositoryToken,
  type SignInRepository,
} from './sign-in.repository';

const millisecondsPerSecond = 1000;

@Injectable()
export class AuthService {
  private readonly oneTimeCodeLifetimeSeconds: number;
  private readonly sessionLifetimeSeconds: number;

  constructor(
    @Inject(identityRepositoryToken)
    private readonly identities: IdentityRepository,
    @Inject(oneTimeCodeRepositoryToken)
    private readonly oneTimeCodes: OneTimeCodeRepository,
    @Inject(signInRepositoryToken)
    private readonly signIns: SignInRepository,
    private readonly companyService: CompanyService,
    private readonly restaurantService: RestaurantService,
    private readonly rbacService: RbacService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
    private readonly redirectAddresses: RedirectAddresses,
    configService: ConfigService,
  ) {
    this.oneTimeCodeLifetimeSeconds = Number(
      configService.getOrThrow<string>('ONE_TIME_CODE_LIFETIME_SECONDS'),
    );
    this.sessionLifetimeSeconds = Number(
      configService.getOrThrow<string>('SESSION_LIFETIME_SECONDS'),
    );
  }

  /**
   * Signs a restaurant up under the partner whose domain the request came to: its
   * identity, a company named after the restaurant, the restaurant in it, and the
   * company's Owner, all or nothing (SPEC-0001, FR5; ADR-0018). Answers with the
   * restaurant's admin address and a one-time code that signs the Owner in there (FR6).
   */
  async signUp(
    signUpRequest: SignUpRequest,
    partnerHost: string,
  ): Promise<{ redirectUrl: string }> {
    const partnerId = this.scopeContext.currentScope()?.partnerId;
    if (!partnerId) {
      // The middleware gives every request a scope; reaching here without one is a bug.
      throw new Error('Sign-up needs the partner in scope');
    }
    // Before the transaction, so it stays short: hashing takes the longest.
    const passwordHash = await hashPassword(signUpRequest.password);
    const { code, codeHash } = createOneTimeCode();

    const restaurant = await this.transaction.run(async () => {
      const identity = await this.identities.createIdentity({
        email: signUpRequest.email,
        passwordHash,
      });
      // The new Owner is signed in at once, and the code carries them into this SSO
      // session (ADR-0019).
      const signIn = await this.signIns.createSignIn({
        identityId: identity.id,
        expiresAt: new Date(
          Date.now() + this.sessionLifetimeSeconds * millisecondsPerSecond,
        ),
      });
      // The partner alone, never a restaurant: the new one is not in any scope yet.
      const newRestaurant = await this.scopeContext.runWithScope(
        { partnerId },
        async () => {
          const company = await this.companyService.createCompany(
            signUpRequest.restaurantName,
          );
          const restaurant = await this.restaurantService.createRestaurant(
            signUpRequest.restaurantName,
            company.id,
          );
          // Company-level, so the Owner reaches every restaurant the company will have.
          await this.rbacService.assignCompanyOwner(identity.id, company.id);
          return restaurant;
        },
      );
      await this.scopeContext.runWithScope(
        { partnerId, restaurantId: newRestaurant.id },
        async () => {
          await this.oneTimeCodes.createOneTimeCode({
            codeHash,
            identityId: identity.id,
            restaurantId: newRestaurant.id,
            signInId: signIn.id,
            expiresAt: new Date(
              Date.now() +
                this.oneTimeCodeLifetimeSeconds * millisecondsPerSecond,
            ),
          });
        },
      );
      return newRestaurant;
    });

    return {
      redirectUrl: this.redirectAddresses.restaurantAdmin(
        `${restaurant.slug}.${partnerHost}`,
        code,
      ),
    };
  }
}
