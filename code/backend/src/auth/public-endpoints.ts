import type { Type } from '@nestjs/common';

/** Where a request arrives: a restaurant in scope makes it a restaurant address. */
export type AddressKind = 'partnerDomain' | 'restaurantAddress';

type MethodName<Controller> = {
  [Key in keyof Controller]: Controller[Key] extends (
    ...methodArguments: never[]
  ) => unknown
    ? Key
    : never;
}[keyof Controller] &
  string;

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

/**
 * Every endpoint open without a sign-in. Anything not here is closed (ADR-0017). The
 * first entries come with sign-up (ML-0006).
 */
export const publicEndpoints: PublicEndpoint[] = [];

export const publicEndpointsToken = Symbol('PublicEndpoints');
