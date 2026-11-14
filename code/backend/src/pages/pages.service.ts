import { Injectable } from '@nestjs/common';
import type { PageLinksData } from '@menu-labs/shared/api';
import { ScopeContextService } from '../database/scope-context.service';
import { DomainService } from '../domain/domain.service';
import { PageAddresses } from './page-addresses';

@Injectable()
export class PagesService {
  constructor(
    private readonly scopeContext: ScopeContextService,
    private readonly domainService: DomainService,
    private readonly pageAddresses: PageAddresses,
  ) {}

  /**
   * The addresses of the pages around the address asked from (ADR-0026): the partner's
   * always, the restaurant's too when the address is a restaurant's. `requestHost` has
   * already resolved to this scope, so it is the restaurant's checked address.
   */
  async findLinks(requestHost: string): Promise<PageLinksData> {
    const scope = this.scopeContext.currentScope();
    if (!scope) {
      // The middleware gives every request a scope; reaching here without one is a bug.
      throw new Error('Page links need the partner in scope');
    }
    const partnerAddress = await this.domainService.findPartnerAddress(
      scope.partnerId,
    );
    const partner = {
      homeUrl: this.pageAddresses.partnerHome(partnerAddress),
      signUpUrl: this.pageAddresses.signUp(partnerAddress),
      signInUrl: this.pageAddresses.partnerSignIn(partnerAddress),
    };
    if (!scope.restaurantId) {
      return { partner };
    }
    return {
      partner,
      restaurant: {
        homeUrl: this.pageAddresses.restaurantHome(requestHost),
        adminUrl: this.pageAddresses.restaurantAdmin(requestHost),
        signInUrl: this.pageAddresses.partnerSso(partnerAddress, requestHost),
      },
    };
  }
}
