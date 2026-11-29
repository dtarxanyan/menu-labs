import {
  RequestMethod,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { UnknownElementException } from '@nestjs/core/errors/exceptions/unknown-element.exception';
import request from 'supertest';
import { globalPrefix as apiPrefix } from '../../src/app/global-prefix';
import { AuthController } from '../../src/auth/auth.controller';
import { RbacController } from '../../src/auth/rbac.controller';
import { Audience } from '../../src/generated/prisma/enums';
import { PagesController } from '../../src/pages/pages.controller';
import {
  publicEndpointsToken,
  type AddressKind,
  type PublicEndpoint,
} from '../../src/auth/public-endpoint';
import { actionNameOf } from '../../src/rbac/action-name';
import {
  routePoliciesToken,
  type RoutePolicy,
} from '../../src/rbac/route-policy';

export type Route = {
  httpMethod: string;
  path: string;
  controller: Type<unknown>;
  method: string;
};

const joinPath = (...parts: string[]) =>
  `/${parts
    .flatMap((part) => part.split('/'))
    .filter((segment) => segment !== '')
    .join('/')}`;

/**
 * Every route the application serves, read from Nest's own metadata rather than
 * Express's router, which changes between versions. The app must import
 * `DiscoveryModule`. A `:param` is filled with a placeholder, so the route can be called.
 */
export function listRoutes(
  app: INestApplication,
  globalPrefix = apiPrefix,
): Route[] {
  const metadataScanner = new MetadataScanner();
  return app
    .get(DiscoveryService)
    .getControllers()
    .flatMap(({ metatype }) => {
      const controller = metatype as Type<unknown>;
      const controllerPaths = [
        Reflect.getMetadata(PATH_METADATA, controller) ?? '',
      ].flat() as string[];
      return metadataScanner
        .getAllMethodNames(controller.prototype)
        .flatMap((method) => {
          const handler = controller.prototype[method];
          const methodPaths = Reflect.getMetadata(PATH_METADATA, handler);
          if (methodPaths === undefined) {
            return [];
          }
          const requestMethod: RequestMethod =
            Reflect.getMetadata(METHOD_METADATA, handler) ?? RequestMethod.GET;
          return controllerPaths.flatMap((controllerPath) =>
            ([methodPaths].flat() as string[]).map((methodPath) => ({
              httpMethod:
                requestMethod === RequestMethod.ALL
                  ? 'GET'
                  : RequestMethod[requestMethod],
              path: joinPath(globalPrefix, controllerPath, methodPath).replace(
                /:[^/]+/g,
                'placeholder',
              ),
              controller,
              method,
            })),
          );
        });
    });
}

/**
 * The routes that answer something other than 401 (404 on an address that names no
 * restaurant) to a caller with no sign-in, where the public list does not open them — each named as "METHOD /path on <kind of address>".
 * An app with no public list treats every route as closed.
 */
export async function findRoutesOpenWithoutSignIn(
  app: INestApplication,
  options: {
    requestHostHeader: string;
    addresses: Record<AddressKind, string>;
  },
): Promise<string[]> {
  const publicEndpoints: PublicEndpoint[] = (() => {
    try {
      return app.get(publicEndpointsToken);
    } catch (error) {
      // No list in this app: every route counts as closed. Anything else is a real error.
      if (error instanceof UnknownElementException) {
        return [];
      }
      throw error;
    }
  })();
  const isPublic = (route: Route, addressKind: AddressKind) =>
    publicEndpoints.some(
      (entry) =>
        entry.controller === route.controller &&
        entry.method === route.method &&
        entry.publicOn.includes(addressKind),
    );

  const openRoutes: string[] = [];
  for (const route of listRoutes(app)) {
    for (const [addressKind, address] of Object.entries(options.addresses) as [
      AddressKind,
      string,
    ][]) {
      if (isPublic(route, addressKind)) {
        continue;
      }
      const response = await request(app.getHttpServer())
        [route.httpMethod.toLowerCase() as 'get'](route.path)
        .set(options.requestHostHeader, address);
      // An address that names no restaurant hides its closed routes behind 404 (ML-0018).
      const closedStatus =
        addressKind === 'unknownRestaurantAddress' ? 404 : 401;
      if (response.status !== closedStatus) {
        openRoutes.push(
          `${route.httpMethod} ${route.path} on ${addressKind} answered ${response.status}`,
        );
      }
    }
  }
  return openRoutes;
}

/**
 * The routes on no public list that have no policy in the config (ADR-0022) — each named
 * as "METHOD /path (action)". A route public on one kind of address only is on the list,
 * so it skips the gates; on the other kind it is refused, with no policy, by the gate.
 */
export function findRoutesWithoutPolicy(app: INestApplication): string[] {
  const publicEndpoints: PublicEndpoint[] = app.get(publicEndpointsToken);
  const routePolicies: RoutePolicy[] = app.get(routePoliciesToken);
  const isListed = (
    route: Route,
    entries: { controller: Type<unknown>; method: string }[],
  ) =>
    entries.some(
      (entry) =>
        entry.controller === route.controller && entry.method === route.method,
    );

  return listRoutes(app)
    .filter(
      (route) =>
        !isListed(route, publicEndpoints) && !isListed(route, routePolicies),
    )
    .map(
      (route) =>
        `${route.httpMethod} ${route.path} (${actionNameOf(route.controller, route.method)})`,
    );
}

/**
 * The controller class names that more than one class of the application uses — each as
 * "Name: path, path". Action names come from the class name, so two such classes would
 * share them, and one could run under the other's policy (ADR-0022).
 */
export function findControllerNamesUsedTwice(app: INestApplication): string[] {
  const classesByName = new Map<string, Type<unknown>[]>();
  for (const controller of new Set(
    listRoutes(app).map((route) => route.controller),
  )) {
    classesByName.set(controller.name, [
      ...(classesByName.get(controller.name) ?? []),
      controller,
    ]);
  }
  return [...classesByName]
    .filter(([, classes]) => classes.length > 1)
    .map(
      ([name, classes]) =>
        `${name}: ${classes
          .map((controller) => Reflect.getMetadata(PATH_METADATA, controller))
          .join(', ')}`,
    );
}

// ADR-0028: an audience's routes live under its prefix; a few shared ones keep
// `/api/<resource>`. The audiences are the database's enum `audience`, the one list the
// paths, the identities and the roles share (ML-0026): a path under a word it does not
// hold is under no audience's prefix.
const audiencePrefixes: string[] = Object.values(Audience);
const sharedControllers: Type<unknown>[] = [
  AuthController,
  PagesController,
  RbacController,
];

/**
 * The routes that break the paths by audience (ADR-0028) — each as "METHOD /path: why":
 * a route under no audience's prefix and not a shared one; a `public/` route off the
 * public list; a `staff/`, `client/` or `partner/` route on it, or with no policy; an
 * open route outside `public/` that is not a shared one.
 */
export function findRoutesBreakingPrefixes(
  app: INestApplication,
  globalPrefix = apiPrefix,
): string[] {
  const publicEndpoints: PublicEndpoint[] = app.get(publicEndpointsToken);
  const routePolicies: RoutePolicy[] = app.get(routePoliciesToken);
  const isListed = (
    route: Route,
    entries: { controller: Type<unknown>; method: string }[],
  ) =>
    entries.some(
      (entry) =>
        entry.controller === route.controller && entry.method === route.method,
    );

  return listRoutes(app, globalPrefix).flatMap((route) => {
    const audience = audiencePrefixes.find((prefix) =>
      route.path.startsWith(`/${globalPrefix}/${prefix}/`),
    );
    const isShared = sharedControllers.includes(route.controller);
    const isPublic = isListed(route, publicEndpoints);
    const name = `${route.httpMethod} ${route.path}`;
    if (!audience) {
      if (!isShared) {
        return [`${name}: under no audience's prefix, and not a shared route`];
      }
      return [];
    }
    if (audience === 'public') {
      return isPublic
        ? []
        : [`${name}: under public/, but not on the public list`];
    }
    if (isPublic) {
      return [`${name}: under ${audience}/, but on the public list`];
    }
    return isListed(route, routePolicies)
      ? []
      : [`${name}: under ${audience}/, with no policy`];
  });
}
