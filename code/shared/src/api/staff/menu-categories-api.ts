import type { SendToApi } from '@menu-labs/shared/api/client';
import type {
  MoveCategoryInMenuRequestBody,
  TimeWindowRequestBody,
} from '@menu-labs/shared/api/menus/categories-types';

/**
 * A category's place in a menu, for a restaurant's signed-in staff (ADR-0028): put it in
 * or take it out, move it, show or hide it and set its window there — one function each.
 */
export function staffMenuCategoriesApi(send: SendToApi) {
  const placePath = (menuId: string, categoryId: string) =>
    `/staff/menus/${menuId}/categories/${categoryId}`;
  return {
    add: (menuId: string, categoryId: string) =>
      send<undefined>('PUT', placePath(menuId, categoryId)),
    remove: (menuId: string, categoryId: string) =>
      send<undefined>('DELETE', placePath(menuId, categoryId)),
    move: (
      menuId: string,
      categoryId: string,
      requestBody: MoveCategoryInMenuRequestBody,
    ) =>
      send<undefined>(
        'PUT',
        `${placePath(menuId, categoryId)}/sort-order`,
        requestBody,
      ),
    show: (menuId: string, categoryId: string) =>
      send<undefined>('POST', `${placePath(menuId, categoryId)}/show`),
    hide: (menuId: string, categoryId: string) =>
      send<undefined>('POST', `${placePath(menuId, categoryId)}/hide`),
    setTimeWindow: (
      menuId: string,
      categoryId: string,
      requestBody: TimeWindowRequestBody,
    ) =>
      send<undefined>(
        'PUT',
        `${placePath(menuId, categoryId)}/time-window`,
        requestBody,
      ),
    clearTimeWindow: (menuId: string, categoryId: string) =>
      send<undefined>('DELETE', `${placePath(menuId, categoryId)}/time-window`),
  };
}
