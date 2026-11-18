import type { SendToApi } from '@menu-labs/shared/api/client';
import type { AttachImageRequestBody } from '@menu-labs/shared/api/images/images-types';
import type { LanguageCode } from '@menu-labs/shared/api/language';
import type { CreatedRecordData } from '@menu-labs/shared/api/menus/categories-types';
import type {
  CreateDishRequestBody,
  DeletedDishesData,
  DishPriceRequestBody,
  DishTextsData,
  DishTextsRequestBody,
  StaffDishesData,
} from '@menu-labs/shared/api/menus/dishes-types';

/** A restaurant's dishes for its signed-in staff (ADR-0028), one function each. */
export function staffDishesApi(send: SendToApi) {
  return {
    list: (filter: { inCategory?: boolean } = {}) =>
      send<StaffDishesData>(
        'GET',
        filter.inCategory === undefined
          ? '/staff/dishes'
          : `/staff/dishes?inCategory=${filter.inCategory}`,
      ),
    listDeleted: () => send<DeletedDishesData>('GET', '/staff/dishes/deleted'),
    getTexts: (dishId: string) =>
      send<DishTextsData>('GET', `/staff/dishes/${dishId}/texts`),
    create: (requestBody: CreateDishRequestBody) =>
      send<CreatedRecordData>('POST', '/staff/dishes', requestBody),
    saveTexts: (
      dishId: string,
      language: LanguageCode,
      requestBody: DishTextsRequestBody,
    ) =>
      send<undefined>(
        'PUT',
        `/staff/dishes/${dishId}/texts/${language}`,
        requestBody,
      ),
    removeTexts: (dishId: string, language: LanguageCode) =>
      send<undefined>('DELETE', `/staff/dishes/${dishId}/texts/${language}`),
    setPrice: (dishId: string, requestBody: DishPriceRequestBody) =>
      send<undefined>('PUT', `/staff/dishes/${dishId}/price`, requestBody),
    show: (dishId: string) =>
      send<undefined>('POST', `/staff/dishes/${dishId}/show`),
    hide: (dishId: string) =>
      send<undefined>('POST', `/staff/dishes/${dishId}/hide`),
    setImage: (dishId: string, requestBody: AttachImageRequestBody) =>
      send<undefined>('PUT', `/staff/dishes/${dishId}/image`, requestBody),
    delete: (dishId: string) =>
      send<undefined>('DELETE', `/staff/dishes/${dishId}`),
    restore: (dishId: string) =>
      send<undefined>('POST', `/staff/dishes/${dishId}/restore`),
  };
}
