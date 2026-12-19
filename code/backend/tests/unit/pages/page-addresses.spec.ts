import { ConfigService } from '@nestjs/config';
import {
  codeParameter,
  PageAddresses,
  restaurantParameter,
  tableParameter,
} from '../../../src/pages/page-addresses';

const localSiteSettings = {
  PARTNER_SITE_ADDRESS_TEMPLATE: 'http://{partnerAddress}:4200',
  RESTAURANT_SITE_ADDRESS_TEMPLATE: 'http://{restaurantAddress}:4300',
  RESTAURANT_ADMIN_ADDRESS_TEMPLATE: 'http://{restaurantAddress}:4400/admin',
  API_ADDRESS_TEMPLATE: 'http://{address}:3000/api',
};

describe('PageAddresses', () => {
  const pageAddresses = new PageAddresses(new ConfigService(localSiteSettings));

  // AC5 — the same addresses as before the pages module
  it("builds a restaurant's admin from its base and the resolved address, carrying the code", () => {
    const address = new URL(
      pageAddresses.restaurantAdmin('demo.menulabs.localhost', 'the-code'),
    );

    expect(address.origin).toBe('http://demo.menulabs.localhost:4400');
    expect(address.pathname).toBe('/admin');
    expect([...address.searchParams]).toEqual([[codeParameter, 'the-code']]);
  });

  // AC5
  it("builds a restaurant's admin with no code when none is given", () => {
    expect(pageAddresses.restaurantAdmin('demo.menulabs.localhost')).toBe(
      'http://demo.menulabs.localhost:4400/admin',
    );
  });

  // ML-0021 AC4, AC6 — sign-in is the partner's page opened on its dialog (ADR-0030)
  it("builds the partner's page opened on sign-in, carrying the restaurant only when there is one", () => {
    expect(pageAddresses.partnerSignIn('menulabs.localhost')).toBe(
      'http://menulabs.localhost:4200/#signin',
    );
    // The query before the fragment, or the browser would read the restaurant as part of it.
    expect(
      pageAddresses.partnerSignIn(
        'menulabs.localhost',
        'demo.menulabs.localhost',
      ),
    ).toBe(
      `http://menulabs.localhost:4200/?${restaurantParameter}=demo.menulabs.localhost#signin`,
    );
  });

  // AC5
  it("builds the partner's SSO endpoint on the API's base, carrying the restaurant", () => {
    const address = new URL(
      pageAddresses.partnerSso('menulabs.localhost', 'demo.menulabs.localhost'),
    );

    expect(address.origin + address.pathname).toBe(
      'http://menulabs.localhost:3000/api/auth/sso',
    );
    expect([...address.searchParams]).toEqual([
      [restaurantParameter, 'demo.menulabs.localhost'],
    ]);
  });

  // ML-0021 AC4 — sign-up is the partner's page opened on its dialog (ADR-0030)
  it("builds the partner's home page, that page opened on sign-up, and the restaurant's home page", () => {
    expect(pageAddresses.partnerHome('menulabs.localhost')).toBe(
      'http://menulabs.localhost:4200/',
    );
    expect(pageAddresses.signUp('menulabs.localhost')).toBe(
      'http://menulabs.localhost:4200/#signup',
    );
    expect(pageAddresses.restaurantHome('demo.menulabs.localhost')).toBe(
      'http://demo.menulabs.localhost:4300/',
    );
  });

  // ML-0030 AC1 — a QR code holds the restaurant's home with the table's code, no menu
  it("builds a table's link: the restaurant's home with its code", () => {
    expect(
      pageAddresses.restaurantTable('demo.menulabs.localhost', 'demo01'),
    ).toBe('http://demo.menulabs.localhost:4300/?table=demo01');
    const address = new URL(
      pageAddresses.restaurantTable('demo.menulabs.localhost', 'a&b=c'),
    );
    expect([...address.searchParams]).toEqual([[tableParameter, 'a&b=c']]);
  });

  // AC4 — a value is a query parameter, never part of the address it leads to
  it('keeps a hostile value inside its parameter', () => {
    const address = new URL(
      pageAddresses.partnerSignIn(
        'menulabs.localhost',
        'evil.example/steal?x=1#',
      ),
    );

    expect(address.host).toBe('menulabs.localhost:4200');
    expect(address.searchParams.get(restaurantParameter)).toBe(
      'evil.example/steal?x=1#',
    );
    // ML-0021 — a `#` in the value does not replace the dialog's fragment.
    expect(address.hash).toBe('#signin');
  });

  it('builds AWS-shaped addresses — https, no port, a base given with a trailing slash', () => {
    const onAws = new PageAddresses(
      new ConfigService({
        PARTNER_SITE_ADDRESS_TEMPLATE: 'https://{partnerAddress}/',
        RESTAURANT_SITE_ADDRESS_TEMPLATE: 'https://{restaurantAddress}',
        RESTAURANT_ADMIN_ADDRESS_TEMPLATE: 'https://{restaurantAddress}/admin',
        API_ADDRESS_TEMPLATE: 'https://{address}/api',
      }),
    );

    expect(onAws.partnerSignIn('menulabs.com')).toBe(
      'https://menulabs.com/#signin',
    );
    expect(onAws.restaurantAdmin('demo.menulabs.com')).toBe(
      'https://demo.menulabs.com/admin',
    );
    expect(
      new URL(onAws.partnerSso('menulabs.com', 'demo.menulabs.com')).pathname,
    ).toBe('/api/auth/sso');
  });
});
