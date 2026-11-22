import { Inject, Injectable } from '@nestjs/common';
import type { PageLinksData } from '@menu-labs/shared/api';
import {
  isHostname,
  normalizeHostname,
  splitFirstLabel,
} from '../common/hostname';
import { ScopeContextService } from '../database/scope-context.service';
import {
  domainRepositoryToken,
  type DomainRepository,
} from './domain.repository';
import { PageAddresses } from './page-addresses';
import {
  partnerRepositoryToken,
  type PartnerRepository,
} from './partner.repository';

/** What an address names: a partner, and a restaurant's slug when it names one. */
export type ResolvedAddress = { partnerId: string; restaurantSlug?: string };

@Injectable()
export class PagesService {
  constructor(
    private readonly scopeContext: ScopeContextService,
    @Inject(domainRepositoryToken)
    private readonly domains: DomainRepository,
    @Inject(partnerRepositoryToken)
    private readonly partners: PartnerRepository,
    private readonly pageAddresses: PageAddresses,
  ) {}

  /**
   * The partner `requestHost` belongs to, and the slug of the restaurant it names, if any
   * (ADR-0016) — or null when it belongs to none: a partner's domain gives the partner
   * alone; `<slug>.<partner-domain>` gives the partner and the slug. Whether a
   * restaurant has that slug is not this module's to say (ADR-0027).
   */
  async resolveAddress(requestHost: string): Promise<ResolvedAddress | null> {
    const hostname = normalizeHostname(requestHost);
    if (!isHostname(hostname)) {
      return null;
    }

    const partnerId = await this.domains.findPartnerIdByHostname(hostname);
    if (partnerId) {
      return { partnerId };
    }

    const subdomain = splitFirstLabel(hostname);
    if (!subdomain) {
      return null;
    }
    const subdomainPartnerId = await this.domains.findPartnerIdByHostname(
      subdomain.rest,
    );
    return subdomainPartnerId
      ? { partnerId: subdomainPartnerId, restaurantSlug: subdomain.firstLabel }
      : null;
  }

  /**
   * The partner's domain — where its sign-in page and SSO endpoint are (ADR-0019). A
   * partner has one today. With none, or several, this fails rather than choose: which
   * domain is a partner's main one is not decided (ADR-0012, open questions).
   */
  async findPartnerAddress(partnerId: string): Promise<string> {
    const hostnames = await this.domains.listHostnamesOfPartner(partnerId);
    if (hostnames.length !== 1) {
      throw new Error(
        `Partner ${partnerId} has ${hostnames.length} domains; its main one is not decided`,
      );
    }
    return hostnames[0];
  }

  /**
   * The addresses of the pages around the address asked from (ADR-0026): the partner's
   * always, with its name for its page (ADR-0030), the restaurant's too when the address
   * is a restaurant's. `requestHost` has
   * already resolved to this scope, so it is the restaurant's checked address.
   */
  async findLinks(requestHost: string): Promise<PageLinksData> {
    const scope = this.scopeContext.currentScope();
    if (!scope) {
      // The middleware gives every request a scope; reaching here without one is a bug.
      throw new Error('Page links need the partner in scope');
    }
    const partnerAddress = await this.findPartnerAddress(scope.partnerId);
    const partner = {
      name: await this.partners.findName(scope.partnerId),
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
