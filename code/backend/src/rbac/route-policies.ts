import { AuthController } from '../auth/auth.controller';
import { MenuController } from '../menu/menu.controller';
import { RestaurantController } from '../restaurant/restaurant.controller';
import { basePolicy, editMenuPolicy, readFullMenuPolicy } from './policies';
import { RbacController } from './rbac.controller';
import { routePolicy, type RoutePolicy } from './route-policy';

/**
 * The policy of every closed route. A route on no public list must be here, or the route
 * test fails (ADR-0022). Only `rbac.module.ts` imports this file: `rbac` → a controller →
 * its service → `rbac` must never close a cycle of imports (nest-dev.md).
 */
export const routePolicies: RoutePolicy[] = [
  routePolicy({
    controller: AuthController,
    method: 'session',
    policy: basePolicy,
  }),
  routePolicy({
    controller: AuthController,
    method: 'signOut',
    policy: basePolicy,
  }),
  routePolicy({
    controller: RbacController,
    method: 'allowedActions',
    policy: basePolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'listForStaff',
    policy: readFullMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'listDeleted',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'create',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'findTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'saveTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'removeTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'move',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'publish',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'unpublish',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'delete',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: MenuController,
    method: 'restore',
    policy: editMenuPolicy,
  }),
  // Publishing the restaurant shows its menus to guests: an edit of the menu (FR28).
  routePolicy({
    controller: RestaurantController,
    method: 'publish',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: RestaurantController,
    method: 'unpublish',
    policy: editMenuPolicy,
  }),
];
