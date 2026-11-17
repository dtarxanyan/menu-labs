import type { SendToApi } from '@menu-labs/shared/api/client';
import type { MoveDishInCategoryRequestBody } from '@menu-labs/shared/api/menus/dishes-types';

/**
 * A dish's place in a category, for a restaurant's signed-in staff (ADR-0028): put it in
 * or take it out, and move it — one function each.
 */
export function staffCategoryDishesApi(send: SendToApi) {
  const placePath = (categoryId: string, dishId: string) =>
    `/staff/categories/${categoryId}/dishes/${dishId}`;
  return {
    add: (categoryId: string, dishId: string) =>
      send<undefined>('PUT', placePath(categoryId, dishId)),
    remove: (categoryId: string, dishId: string) =>
      send<undefined>('DELETE', placePath(categoryId, dishId)),
    move: (
      categoryId: string,
      dishId: string,
      requestBody: MoveDishInCategoryRequestBody,
    ) =>
      send<undefined>(
        'PUT',
        `${placePath(categoryId, dishId)}/sort-order`,
        requestBody,
      ),
  };
}
