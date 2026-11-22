import { ScopeContextService } from '../../../src/database/scope-context.service';
import type { DomainRepository } from '../../../src/pages/domain.repository';
import type { PageAddresses } from '../../../src/pages/page-addresses';
import type { PartnerRepository } from '../../../src/pages/partner.repository';
import { PagesService } from '../../../src/pages/pages.service';

const partnerIdsByHostname: Record<string, string> = {
  'menulabs.localhost': 'menulabs-partner',
};

describe('PagesService.resolveAddress', () => {
  const domains: DomainRepository = {
    findPartnerIdByHostname: async (hostname: string) =>
      partnerIdsByHostname[hostname] ?? null,
    listHostnamesOfPartner: async () => [],
  };
  const pagesService = new PagesService(
    new ScopeContextService(),
    domains,
    {} as PartnerRepository,
    {} as PageAddresses,
  );

  it('gives the partner alone for its domain', async () => {
    await expect(
      pagesService.resolveAddress('menulabs.localhost'),
    ).resolves.toEqual({ partnerId: 'menulabs-partner' });
  });

  // ADR-0027: whether a restaurant has the slug is `restaurant`'s to say, not this module's
  it('gives the partner and the slug under its domain, any slug', async () => {
    await expect(
      pagesService.resolveAddress('Nobody.MenuLabs.localhost:4300'),
    ).resolves.toEqual({
      partnerId: 'menulabs-partner',
      restaurantSlug: 'nobody',
    });
  });

  it.each([
    ['a domain no partner has', 'nobody.localhost'],
    ['a name two levels below a partner domain', 'a.demo.menulabs.localhost'],
    ['a value that is no address', 'demo menulabs.localhost'],
  ])('gives nothing for %s', async (_case, requestHost) => {
    await expect(pagesService.resolveAddress(requestHost)).resolves.toBeNull();
  });
});
