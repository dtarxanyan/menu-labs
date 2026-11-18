import type { SendToApi } from '@menu-labs/shared/api/client';
import type { AttachImageRequestBody } from '@menu-labs/shared/api/images/images-types';
import type { LanguageCode } from '@menu-labs/shared/api/language';
import type {
  CategoryTextsData,
  CategoryTextsRequestBody,
  CreateCategoryRequestBody,
  CreatedRecordData,
  DeletedCategoriesData,
  StaffCategoriesData,
  TimeWindowRequestBody,
} from '@menu-labs/shared/api/menus/categories-types';

/** A restaurant's categories for its signed-in staff (ADR-0028), one function each. */
export function staffCategoriesApi(send: SendToApi) {
  return {
    list: (filter: { inMenu?: boolean } = {}) =>
      send<StaffCategoriesData>(
        'GET',
        filter.inMenu === undefined
          ? '/staff/categories'
          : `/staff/categories?inMenu=${filter.inMenu}`,
      ),
    listDeleted: () =>
      send<DeletedCategoriesData>('GET', '/staff/categories/deleted'),
    getTexts: (categoryId: string) =>
      send<CategoryTextsData>('GET', `/staff/categories/${categoryId}/texts`),
    create: (requestBody: CreateCategoryRequestBody) =>
      send<CreatedRecordData>('POST', '/staff/categories', requestBody),
    saveTexts: (
      categoryId: string,
      language: LanguageCode,
      requestBody: CategoryTextsRequestBody,
    ) =>
      send<undefined>(
        'PUT',
        `/staff/categories/${categoryId}/texts/${language}`,
        requestBody,
      ),
    removeTexts: (categoryId: string, language: LanguageCode) =>
      send<undefined>(
        'DELETE',
        `/staff/categories/${categoryId}/texts/${language}`,
      ),
    show: (categoryId: string) =>
      send<undefined>('POST', `/staff/categories/${categoryId}/show`),
    hide: (categoryId: string) =>
      send<undefined>('POST', `/staff/categories/${categoryId}/hide`),
    setTimeWindow: (categoryId: string, requestBody: TimeWindowRequestBody) =>
      send<undefined>(
        'PUT',
        `/staff/categories/${categoryId}/time-window`,
        requestBody,
      ),
    clearTimeWindow: (categoryId: string) =>
      send<undefined>('DELETE', `/staff/categories/${categoryId}/time-window`),
    setImage: (categoryId: string, requestBody: AttachImageRequestBody) =>
      send<undefined>(
        'PUT',
        `/staff/categories/${categoryId}/image`,
        requestBody,
      ),
    delete: (categoryId: string) =>
      send<undefined>('DELETE', `/staff/categories/${categoryId}`),
    restore: (categoryId: string) =>
      send<undefined>('POST', `/staff/categories/${categoryId}/restore`),
  };
}
