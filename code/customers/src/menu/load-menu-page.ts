import type {
  ApiClient,
  GuestMenuData,
  GuestMenusData,
} from '@menu-labs/shared/api';

/** A menu's page: the menu itself, and the restaurant's menus for the menus sheet. */
export type MenuPage = { menu: GuestMenuData; menus: GuestMenusData['menus'] };

/**
 * A menu's page from the API — both read side by side — or null when the menu answers 404:
 * an unknown, unpublished or deleted menu, or a restaurant not published, which the page
 * turns into the 404 page (SPEC-0002, FR14, FR16). Any other failure is a fault, for
 * `error.tsx`.
 */
export async function loadMenuPage(
  apiClient: ApiClient,
  slug: string,
): Promise<MenuPage | null> {
  const [menuResult, menusResult] = await Promise.all([
    apiClient.public.menus.find(slug),
    apiClient.public.menus.list(),
  ]);
  if (menuResult.outcome === 'error' && menuResult.statusCode === 404) {
    return null;
  }
  if (menuResult.outcome !== 'success' || menusResult.outcome !== 'success') {
    const failed = menuResult.outcome !== 'success' ? menuResult : menusResult;
    throw new Error(
      `The menu page could not be read: ${
        failed.outcome === 'error' ? failed.statusCode : 'no answer'
      }`,
    );
  }
  return { menu: menuResult.data, menus: menusResult.data.menus };
}
