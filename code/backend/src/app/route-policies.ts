import { AuthController } from '../auth/auth.controller';
import { RbacController } from '../auth/rbac.controller';
import { StaffMenuController } from '../menu-management/staff/staff-menu.controller';
import { StaffRestaurantController } from '../menu-management/staff/staff-restaurant.controller';
import {
  basePolicy,
  editMenuPolicy,
  readFullMenuPolicy,
} from '../rbac/policies';
import { routePolicy, type RoutePolicy } from '../rbac/route-policy';

/**
 * The policy of every closed route. A route on no public list must be here, or the route
 * test fails (ADR-0022). At the application's level: it names controllers of every area,
 * and only `src/app/` may import a management module (ADR-0027).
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
    controller: StaffMenuController,
    method: 'list',
    policy: readFullMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'listDeleted',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'create',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'findTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'saveTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'removeTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'move',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'publish',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'unpublish',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'delete',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuController,
    method: 'restore',
    policy: editMenuPolicy,
  }),
  // Publishing the restaurant shows its menus to guests: an edit of the menu (FR28).
  routePolicy({
    controller: StaffRestaurantController,
    method: 'publish',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffRestaurantController,
    method: 'unpublish',
    policy: editMenuPolicy,
  }),
];
