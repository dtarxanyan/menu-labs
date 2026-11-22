import {
  ScopeContextService,
  type Scope,
} from '../../../src/database/scope-context.service';
import { AddressScopeService } from '../../../src/auth/address-scope.service';
import type { DomainRepository } from '../../../src/pages/domain.repository';
import type { PageAddresses } from '../../../src/pages/page-addresses';
import type { PartnerRepository } from '../../../src/pages/partner.repository';
import { PagesService } from '../../../src/pages/pages.service';
import type { RestaurantService } from '../../../src/restaurant/restaurant.service';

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

// The scope comes from the real `pages` reading of the address and a fake restaurant
// lookup — the same cases `DomainService` had before ML-0023.
describe('AddressScopeService', () => {
  let scopeContext: ScopeContextService;
  let scopesSeenBySlugLookup: (Scope | undefined)[];
  let hostnamesLookedUp: string[];
  let addressScope: AddressScopeService;

  beforeEach(() => {
    scopeContext = new ScopeContextService();
    scopesSeenBySlugLookup = [];
    hostnamesLookedUp = [];

    const domains: DomainRepository = {
      findPartnerIdByHostname: async (hostname: string) => {
        hostnamesLookedUp.push(hostname);
        return partnerIdsByHostname[hostname] ?? null;
      },
      listHostnamesOfPartner: async () => [],
    };
    // Like the real one, it sees only the partner in scope.
    const restaurants = {
      findRestaurantIdBySlug: async (slug: string) => {
        const scope = scopeContext.currentScope();
        scopesSeenBySlugLookup.push(scope);
        return scope
          ? (restaurantIdsByPartnerAndSlug[`${scope.partnerId}/${slug}`] ??
              null)
          : null;
      },
    } as unknown as RestaurantService;
    addressScope = new AddressScopeService(
      new PagesService(
        scopeContext,
        domains,
        {} as PartnerRepository,
        {} as PageAddresses,
      ),
      restaurants,
      scopeContext,
    );
  });

  // AC1
  it('gives the partner alone for a partner domain', async () => {
    await expect(
      addressScope.resolveScope('menulabs.localhost'),
    ).resolves.toEqual({ partnerId: menuLabsPartnerId });
  });

  // AC2
  it('gives the partner and the restaurant for <slug>.<partner-domain>', async () => {
    await expect(
      addressScope.resolveScope('demo.menulabs.localhost'),
    ).resolves.toEqual({
      partnerId: menuLabsPartnerId,
      restaurantId: 'menulabs-demo',
    });
  });

  it("looks the slug up in that partner's scope only", async () => {
    await expect(
      addressScope.resolveScope('demo.other.localhost'),
    ).resolves.toEqual({
      partnerId: otherPartnerId,
      restaurantId: 'other-demo',
    });
    expect(scopesSeenBySlugLookup).toEqual([{ partnerId: otherPartnerId }]);
  });

  it('ignores the port and the letter case', async () => {
    await expect(
      addressScope.resolveScope('Demo.MenuLabs.LOCALHOST:4300'),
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
    await expect(addressScope.resolveScope(requestHost)).resolves.toBeNull();
  });

  describe('resolveRequestAddress', () => {
    it.each([
      [
        'a partner domain',
        'menulabs.localhost',
        {
          scope: { partnerId: 'menulabs-partner' },
          addressKind: 'partnerDomain',
        },
      ],
      [
        "a restaurant's address",
        'demo.menulabs.localhost',
        {
          scope: {
            partnerId: 'menulabs-partner',
            restaurantId: 'menulabs-demo',
          },
          addressKind: 'restaurantAddress',
        },
      ],
      // AC7 — the partner is known, so the 404 page can link to it
      [
        'a slug no restaurant of the partner has',
        'nobody.menulabs.localhost',
        {
          scope: { partnerId: 'menulabs-partner' },
          addressKind: 'unknownRestaurantAddress',
        },
      ],
    ])('names the kind of %s', async (_case, requestHost, expected) => {
      await expect(
        addressScope.resolveRequestAddress(requestHost),
      ).resolves.toEqual(expected);
    });

    it.each([
      ['a domain no partner has', 'nobody.localhost'],
      ['a name two levels below a partner domain', 'a.demo.menulabs.localhost'],
    ])('gives nothing for %s', async (_case, requestHost) => {
      await expect(
        addressScope.resolveRequestAddress(requestHost),
      ).resolves.toBeNull();
    });
  });

  it.each([
    ['a value with a space', 'demo menulabs.localhost'],
    ['two addresses joined', 'menulabs.localhost, other.localhost'],
    ['16 KB of letters', 'a'.repeat(16 * 1024)],
  ])(
    'gives nothing for %s, without asking the database',
    async (_case, requestHost) => {
      await expect(addressScope.resolveScope(requestHost)).resolves.toBeNull();
      expect(hostnamesLookedUp).toEqual([]);
    },
  );
});
