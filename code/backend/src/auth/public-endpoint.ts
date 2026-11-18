import type { Type } from '@nestjs/common';
import type { MethodName } from '../common/method-name';

/**
 * Where a request arrives: a partner's domain; a restaurant's address; or an address under
 * a partner's domain that names no restaurant — where only the page links are answered,
 * for the 404 page's link to the partner (ML-0018 planning).
 */
export type AddressKind =
  'partnerDomain' | 'restaurantAddress' | 'unknownRestaurantAddress';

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

export const publicEndpointsToken = Symbol('PublicEndpoints');
