import type { SpotMenu, StaffMenu } from '@menu-labs/shared/api';

/** Whether a menu a table or an area names opens for a guest who scans. */
export type MenuState = 'live' | 'unpublished' | 'deleted';

/**
 * The tables' list names deleted menus too (spec §11); the restaurant's menus are only
 * the ones not deleted, each with whether it is published. A menu the list names but
 * the restaurant's menus do not is deleted.
 */
export function menuState(
  menu: SpotMenu,
  restaurantMenus: StaffMenu[],
): MenuState {
  const restaurantMenu = restaurantMenus.find(
    (candidate) => candidate.id === menu.id,
  );
  if (!restaurantMenu) {
    return 'deleted';
  }
  return restaurantMenu.published ? 'live' : 'unpublished';
}

/** What a scan opens in place of a menu that does not open. */
export type ScanFallback =
  { opens: 'menu'; menuName: string } | { opens: 'home' };

/**
 * A table's own menu that does not open gives way to its area's menu, when that one
 * opens, else to the home page (SPEC-0003, FR18). An area's menu has nothing after it:
 * a scan opens the home page.
 */
export function scanFallback(
  areaMenu: SpotMenu | null,
  restaurantMenus: StaffMenu[],
): ScanFallback {
  return areaMenu && menuState(areaMenu, restaurantMenus) === 'live'
    ? { opens: 'menu', menuName: areaMenu.name }
    : { opens: 'home' };
}

/**
 * A menu's page on the guest's side, `/menu/<slug>` under the restaurant's home page
 * (SPEC-0002) — another app, so the home page comes from the page links.
 */
export function menuAddress(homeUrl: string, slug: string): string {
  return new URL(`menu/${slug}`, homeUrl).href;
}
