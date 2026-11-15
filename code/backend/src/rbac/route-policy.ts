import type { Type } from '@nestjs/common';
import type { MethodName } from '../common/method-name';
import type { Policy } from './policies';

/** The policy a closed controller method's action is checked by (ADR-0022). */
export type RoutePolicy = {
  controller: Type<unknown>;
  method: string;
  policy: Policy;
};

/**
 * Names the route by its controller method, so a renamed method fails to compile and a
 * changed path needs no change — as `publicEndpoint(...)` does (nest-dev.md,
 * Permission / Role System).
 */
export function routePolicy<Controller>(entry: {
  controller: Type<Controller>;
  method: MethodName<Controller>;
  policy: Policy;
}): RoutePolicy {
  return {
    controller: entry.controller,
    method: entry.method,
    policy: entry.policy,
  };
}

/**
 * The list of route policies, provided at the application's level by `RegistriesModule`
 * (ADR-0027). Here, apart from the list, because the list imports the controllers of
 * every area, and `rbac` must not.
 */
export const routePoliciesToken = Symbol('RoutePolicies');
