import { Inject, Injectable } from '@nestjs/common';
import {
  isHostname,
  normalizeHostname,
  splitFirstLabel,
} from '../common/hostname';
import {
  ScopeContextService,
  type Scope,
} from '../database/scope-context.service';
import {
  restaurantRepositoryToken,
  type RestaurantRepository,
} from '../restaurant/restaurant.repository';
import {
  domainRepositoryToken,
  type DomainRepository,
} from './domain.repository';

@Injectable()
export class DomainService {
  constructor(
    @Inject(domainRepositoryToken)
    private readonly domains: DomainRepository,
    @Inject(restaurantRepositoryToken)
    private readonly restaurants: RestaurantRepository,
    private readonly scopeContext: ScopeContextService,
  ) {}

  /**
   * The partner, and the restaurant if the address names one, that `requestHost`
   * belongs to — or null if it belongs to none (ADR-0016): a partner domain gives the
   * partner alone; `<slug>.<partner-domain>` gives the partner and that restaurant.
   */
  async resolveScope(requestHost: string): Promise<Scope | null> {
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
    if (!subdomainPartnerId) {
      return null;
    }

    // A slug is unique only within its partner, so it is looked up in that partner's
    // scope — another partner's restaurant with the same slug is never found.
    const restaurantId = await this.scopeContext.runWithScope(
      { partnerId: subdomainPartnerId },
      () => this.restaurants.findRestaurantIdBySlug(subdomain.firstLabel),
    );
    return restaurantId
      ? { partnerId: subdomainPartnerId, restaurantId }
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
}
