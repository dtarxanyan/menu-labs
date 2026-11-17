import type { SendToApi } from '@menu-labs/shared/api/client';
import type {
  GuestMenuData,
  GuestMenusData,
} from '@menu-labs/shared/api/menus/menus-types';

/** A restaurant's menus for a guest, with no sign-in (ADR-0028), one function each. */
export function publicMenusApi(send: SendToApi) {
  return {
    list: () => send<GuestMenusData>('GET', '/public/menus'),
    find: (slug: string) =>
      send<GuestMenuData>(
        'GET',
        `/public/menus?slug=${encodeURIComponent(slug)}`,
      ),
  };
}
