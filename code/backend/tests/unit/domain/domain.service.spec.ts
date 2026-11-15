import {
  ScopeContextService,
  type Scope,
} from '../../../src/database/scope-context.service';
import type { DomainRepository } from '../../../src/domain/domain.repository';
import { DomainService } from '../../../src/domain/domain.service';
import type { RestaurantRepository } from '../../../src/restaurant/restaurant.repository';

const menuLabsPartnerId = 'menulabs-partner';
const otherPartnerId = 'other-partner';

// What the fake repositories hold: two partner domains, and a `demo` restaurant under
// each partner — the same slug, as two partners may have.
const partnerIdsByHostname: Record<string, string> = {
  'menulabs.localhost': menuLabsPartnerId,
  'other.localhost': otherPartnerId,
};
const restaurantIdsByPartnerAndSlug: Record<string, string> = {
  [`${menuLabsPartnerId}/demo`]: 'menulabs-demo',
  [`${otherPartnerId}/demo`]: 'other-demo',
};

describe('DomainService.resolveScope', () => {
  let scopeContext: ScopeContextService;
  let scopesSeenBySlugLookup: (Scope | undefined)[];
  let hostnamesLookedUp: string[];
  let domainService: DomainService;

  beforeEach(() => {
    scopeContext = new ScopeContextService();
    scopesSeenBySlugLookup = [];
    hostnamesLookedUp = [];

    const domains: DomainRepository = {
      findPartnerIdByHostname: async (hostname) => {
        hostnamesLookedUp.push(hostname);
        return partnerIdsByHostname[hostname] ?? null;
      },
      listHostnamesOfPartner: async () => [],
    };
    // Like the real repository, it sees only the partner in scope.
    const restaurants: RestaurantRepository = {
      listRestaurants: async () => [],
      listTakenSlugs: async () => [],
      findCompanyIdOfRestaurant: async () => null,
      findRestaurantName: async () => null,
      findRestaurantSettings: async () => null,
      findRestaurant: async () => null,
      setPublished: async () => {
        throw new Error('the domain service never publishes restaurants');
      },
      listRestaurantsOfCompany: async () => [],
      createRestaurant: async () => {
        throw new Error('the domain service never creates restaurants');
      },
      findRestaurantIdBySlug: async (slug) => {
        const scope = scopeContext.currentScope();
        scopesSeenBySlugLookup.push(scope);
        return scope
          ? (restaurantIdsByPartnerAndSlug[`${scope.partnerId}/${slug}`] ??
              null)
          : null;
      },
    };
    domainService = new DomainService(domains, restaurants, scopeContext);
  });

  // AC1
  it('gives the partner alone for a partner domain', async () => {
    await expect(
      domainService.resolveScope('menulabs.localhost'),
    ).resolves.toEqual({ partnerId: menuLabsPartnerId });
  });

  // AC2
  it('gives the partner and the restaurant for <slug>.<partner-domain>', async () => {
    await expect(
      domainService.resolveScope('demo.menulabs.localhost'),
    ).resolves.toEqual({
      partnerId: menuLabsPartnerId,
      restaurantId: 'menulabs-demo',
    });
  });

  it("looks the slug up in that partner's scope only", async () => {
    await expect(
      domainService.resolveScope('demo.other.localhost'),
    ).resolves.toEqual({
      partnerId: otherPartnerId,
      restaurantId: 'other-demo',
    });
    expect(scopesSeenBySlugLookup).toEqual([{ partnerId: otherPartnerId }]);
  });

  it('ignores the port and the letter case', async () => {
    await expect(
      domainService.resolveScope('Demo.MenuLabs.LOCALHOST:4300'),
    ).resolves.toEqual({
      partnerId: menuLabsPartnerId,
      restaurantId: 'menulabs-demo',
    });
  });

  it.each([
    ['a slug no restaurant of the partner has', 'nobody.menulabs.localhost'],
    ['a domain no partner has', 'nobody.localhost'],
    ['a subdomain of a domain no partner has', 'demo.nobody.localhost'],
    ['a name two levels below a partner domain', 'a.demo.menulabs.localhost'],
    ['a single label', 'localhost'],
    ['an empty address', ''],
  ])('gives nothing for %s', async (_case, requestHost) => {
    await expect(domainService.resolveScope(requestHost)).resolves.toBeNull();
  });

  it.each([
    ['a value with a space', 'demo menulabs.localhost'],
    ['two addresses joined', 'menulabs.localhost, other.localhost'],
    ['16 KB of letters', 'a'.repeat(16 * 1024)],
  ])(
    'gives nothing for %s, without asking the database',
    async (_case, requestHost) => {
      await expect(domainService.resolveScope(requestHost)).resolves.toBeNull();
      expect(hostnamesLookedUp).toEqual([]);
    },
  );
});
