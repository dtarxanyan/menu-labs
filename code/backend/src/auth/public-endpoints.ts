import type { Type } from '@nestjs/common';
import type { MethodName } from '../common/method-name';
import { MenuController } from '../menu/menu.controller';
import { PagesController } from '../pages/pages.controller';
import { AuthController } from './auth.controller';

/** Where a request arrives: a restaurant in scope makes it a restaurant address. */
export type AddressKind = 'partnerDomain' | 'restaurantAddress';

/** An endpoint anyone may call, without signing in, on the kinds of address listed. */
export type PublicEndpoint = {
  controller: Type<unknown>;
  method: string;
  publicOn: AddressKind[];
};

/**
 * Names the endpoint by its controller method, so a renamed method fails to compile and
 * a changed path needs no change here (nest-dev.md, Permission / Role System).
 */
export function publicEndpoint<Controller>(entry: {
  controller: Type<Controller>;
  method: MethodName<Controller>;
  publicOn: AddressKind | AddressKind[];
}): PublicEndpoint {
  return {
    controller: entry.controller,
    method: entry.method,
    publicOn: Array.isArray(entry.publicOn) ? entry.publicOn : [entry.publicOn],
  };
}

/** Every endpoint open without a sign-in. Anything not here is closed (ADR-0017). */
export const publicEndpoints: PublicEndpoint[] = [
  // A restaurant signs up on its partner's domain only (SPEC-0001, FR1).
  publicEndpoint({
    controller: AuthController,
    method: 'signUp',
    publicOn: 'partnerDomain',
  }),
  // Company staff sign in on their partner's domain only (ADR-0019).
  publicEndpoint({
    controller: AuthController,
    method: 'signIn',
    publicOn: 'partnerDomain',
  }),
  // It sends someone without a session to sign in, so it cannot need one (ADR-0019).
  publicEndpoint({
    controller: AuthController,
    method: 'sso',
    publicOn: 'partnerDomain',
  }),
  // The code is what signs the person in at a restaurant's address (SPEC-0001, FR10).
  publicEndpoint({
    controller: AuthController,
    method: 'exchange',
    publicOn: 'restaurantAddress',
  }),
  // Links to the partner's and the restaurant's pages: nothing in them is secret, and a
  // guest, a 404 page and an admin nobody is signed in to need them (ADR-0026).
  publicEndpoint({
    controller: PagesController,
    method: 'links',
    publicOn: ['partnerDomain', 'restaurantAddress'],
  }),
  // Guests read the restaurant's menus with no sign-in (SPEC-0002, FR18).
  publicEndpoint({
    controller: MenuController,
    method: 'listForGuests',
    publicOn: 'restaurantAddress',
  }),
];

export const publicEndpointsToken = Symbol('PublicEndpoints');
