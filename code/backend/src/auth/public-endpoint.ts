import type { Type } from '@nestjs/common';
import type { MethodName } from '../common/method-name';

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

export const publicEndpointsToken = Symbol('PublicEndpoints');
