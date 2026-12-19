import { AuthController } from '../auth/auth.controller';
import { RbacController } from '../auth/rbac.controller';
import { StaffCategoryController } from '../menu-management/staff/staff-category.controller';
import { StaffCategoryDishController } from '../menu-management/staff/staff-category-dish.controller';
import { StaffDishController } from '../menu-management/staff/staff-dish.controller';
import { StaffMenuController } from '../menu-management/staff/staff-menu.controller';
import { StaffMenuCategoryController } from '../menu-management/staff/staff-menu-category.controller';
import { StaffRestaurantController } from '../menu-management/staff/staff-restaurant.controller';
import { StaffImageController } from '../storage-management/staff/staff-image.controller';
import { StaffAreaController } from '../spot-management/staff/staff-area.controller';
import { StaffSpotController } from '../spot-management/staff/staff-spot.controller';
import {
  basePolicy,
  editMenuPolicy,
  manageSpotsPolicy,
  readFullMenuPolicy,
  showOrHideDishPolicy,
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
  // Categories: every edit, and the lists, are the Owner's and the Admin's (FR28).
  routePolicy({
    controller: StaffCategoryController,
    method: 'list',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'listDeleted',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'create',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'findTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'saveTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'removeTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'show',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'hide',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'setTimeWindow',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'clearTimeWindow',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'delete',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'restore',
    policy: editMenuPolicy,
  }),
  // A category's places in menus: the Owner's and the Admin's (FR28).
  routePolicy({
    controller: StaffMenuCategoryController,
    method: 'add',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuCategoryController,
    method: 'remove',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuCategoryController,
    method: 'move',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuCategoryController,
    method: 'show',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuCategoryController,
    method: 'hide',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuCategoryController,
    method: 'setTimeWindow',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffMenuCategoryController,
    method: 'clearTimeWindow',
    policy: editMenuPolicy,
  }),
  // Publishing the restaurant shows its menus to guests: an edit of the menu (FR28).
  // Dishes: every edit, and the lists, are the Owner's and the Admin's; showing and
  // hiding one the Cook's too (FR28).
  routePolicy({
    controller: StaffDishController,
    method: 'list',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'listDeleted',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'create',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'findTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'saveTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'removeTexts',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'setPrice',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'show',
    policy: showOrHideDishPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'hide',
    policy: showOrHideDishPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'delete',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffDishController,
    method: 'restore',
    policy: editMenuPolicy,
  }),
  // A dish's place in a category: the Owner's and the Admin's (FR28).
  routePolicy({
    controller: StaffCategoryDishController,
    method: 'add',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryDishController,
    method: 'remove',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryDishController,
    method: 'move',
    policy: editMenuPolicy,
  }),
  // Attaching a photo: an edit of the dish or the category (FR28).
  routePolicy({
    controller: StaffDishController,
    method: 'setImage',
    policy: editMenuPolicy,
  }),
  routePolicy({
    controller: StaffCategoryController,
    method: 'setImage',
    policy: editMenuPolicy,
  }),
  // Asking for an upload: the Owner's and the Admin's while only the menu has images
  // (ADR-0024, as noted in ML-0017).
  routePolicy({
    controller: StaffImageController,
    method: 'create',
    policy: editMenuPolicy,
  }),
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
  routePolicy({
    controller: StaffSpotController,
    method: 'list',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffSpotController,
    method: 'cards',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffSpotController,
    method: 'create',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffSpotController,
    method: 'setMenu',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffSpotController,
    method: 'removeMenu',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffSpotController,
    method: 'move',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffSpotController,
    method: 'delete',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffAreaController,
    method: 'create',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffAreaController,
    method: 'rename',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffAreaController,
    method: 'setMenu',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffAreaController,
    method: 'removeMenu',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffAreaController,
    method: 'moveSpots',
    policy: manageSpotsPolicy,
  }),
  routePolicy({
    controller: StaffAreaController,
    method: 'delete',
    policy: manageSpotsPolicy,
  }),
];
