import type { SendToApi } from '@menu-labs/shared/api/client';
import type { LanguageCode } from '@menu-labs/shared/api/language';
import type {
  CreatedMenuData,
  CreateMenuRequestBody,
  DeletedMenusData,
  MenuTextsData,
  MenuTextsRequestBody,
  MoveMenuRequestBody,
  StaffMenuData,
  StaffMenusData,
} from '@menu-labs/shared/api/menus/menus-types';

/** A restaurant's menus for its signed-in staff (ADR-0028), one function each. */
export function staffMenusApi(send: SendToApi) {
  return {
    list: () => send<StaffMenusData>('GET', '/staff/menus'),
    find: (slug: string) =>
      send<StaffMenuData>(
        'GET',
        `/staff/menus?slug=${encodeURIComponent(slug)}`,
      ),
    listDeleted: () => send<DeletedMenusData>('GET', '/staff/menus/deleted'),
    getTexts: (menuId: string) =>
      send<MenuTextsData>('GET', `/staff/menus/${menuId}/texts`),
    create: (requestBody: CreateMenuRequestBody) =>
      send<CreatedMenuData>('POST', '/staff/menus', requestBody),
    saveTexts: (
      menuId: string,
      language: LanguageCode,
      requestBody: MenuTextsRequestBody,
    ) =>
      send<undefined>(
        'PUT',
        `/staff/menus/${menuId}/texts/${language}`,
        requestBody,
      ),
    removeTexts: (menuId: string, language: LanguageCode) =>
      send<undefined>('DELETE', `/staff/menus/${menuId}/texts/${language}`),
    move: (menuId: string, requestBody: MoveMenuRequestBody) =>
      send<undefined>('PUT', `/staff/menus/${menuId}/sort-order`, requestBody),
    publish: (menuId: string) =>
      send<undefined>('POST', `/staff/menus/${menuId}/publish`),
    unpublish: (menuId: string) =>
      send<undefined>('POST', `/staff/menus/${menuId}/unpublish`),
    delete: (menuId: string) =>
      send<undefined>('DELETE', `/staff/menus/${menuId}`),
    restore: (menuId: string) =>
      send<undefined>('POST', `/staff/menus/${menuId}/restore`),
  };
}
