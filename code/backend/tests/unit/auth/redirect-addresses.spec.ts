import { ConfigService } from '@nestjs/config';
import {
  codeParameter,
  RedirectAddresses,
  restaurantParameter,
} from '../../../src/auth/redirect-addresses';

describe('RedirectAddresses', () => {
  const redirectAddresses = new RedirectAddresses(
    new ConfigService({
      RESTAURANT_ADMIN_ADDRESS_TEMPLATE:
        'http://{restaurantAddress}:4400/admin',
      PARTNER_SIGN_IN_ADDRESS_TEMPLATE: 'http://{partnerAddress}:4200/login',
      PARTNER_SSO_ADDRESS_TEMPLATE: 'http://{partnerAddress}:3000/api/auth/sso',
    }),
  );

  // AC10
  it("builds a restaurant's admin from its template and the resolved address, carrying the code", () => {
    const address = new URL(
      redirectAddresses.restaurantAdmin('demo.menulabs.localhost', 'the-code'),
    );

    expect(address.origin).toBe('http://demo.menulabs.localhost:4400');
    expect(address.pathname).toBe('/admin');
    expect([...address.searchParams]).toEqual([[codeParameter, 'the-code']]);
  });

  // AC10
  it("builds the partner's sign-in page, carrying the restaurant only when there is one", () => {
    expect(redirectAddresses.partnerSignIn('menulabs.localhost')).toBe(
      'http://menulabs.localhost:4200/login',
    );
    const withRestaurant = new URL(
      redirectAddresses.partnerSignIn(
        'menulabs.localhost',
        'demo.menulabs.localhost',
      ),
    );
    expect(withRestaurant.origin + withRestaurant.pathname).toBe(
      'http://menulabs.localhost:4200/login',
    );
    expect([...withRestaurant.searchParams]).toEqual([
      [restaurantParameter, 'demo.menulabs.localhost'],
    ]);
  });

  // AC10
  it("builds the partner's SSO endpoint, carrying the restaurant", () => {
    const address = new URL(
      redirectAddresses.partnerSso(
        'menulabs.localhost',
        'demo.menulabs.localhost',
      ),
    );

    expect(address.origin + address.pathname).toBe(
      'http://menulabs.localhost:3000/api/auth/sso',
    );
    expect([...address.searchParams]).toEqual([
      [restaurantParameter, 'demo.menulabs.localhost'],
    ]);
  });

  // AC10 — a value is a query parameter, never part of the address it leads to
  it('keeps a hostile value inside its parameter', () => {
    const address = new URL(
      redirectAddresses.partnerSignIn(
        'menulabs.localhost',
        'evil.example/steal?x=1#',
      ),
    );

    expect(address.host).toBe('menulabs.localhost:4200');
    expect(address.searchParams.get(restaurantParameter)).toBe(
      'evil.example/steal?x=1#',
    );
  });
});
