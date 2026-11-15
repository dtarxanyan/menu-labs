import type { SendToApi } from '@menu-labs/shared/api/client';
import type { LanguageCode } from '@menu-labs/shared/api/language';
import type {
  CreatedMenuData,
  CreateMenuRequestBody,
  DeletedMenusData,
  GuestMenusData,
  MenuTextsData,
  MenuTextsRequestBody,
  MoveMenuRequestBody,
  StaffMenusData,
} from '@menu-labs/shared/api/menus/menus-types';

/** The `menu` module's endpoints (SPEC-0002), one function each. */
export function menusApi(send: SendToApi) {
  return {
    getGuestMenus: () => send<GuestMenusData>('GET', '/menus'),
    getStaffMenus: () => send<StaffMenusData>('GET', '/menus/staff'),
    getDeletedMenus: () => send<DeletedMenusData>('GET', '/menus/deleted'),
    getTexts: (menuId: string) =>
      send<MenuTextsData>('GET', `/menus/${menuId}/texts`),
    create: (requestBody: CreateMenuRequestBody) =>
      send<CreatedMenuData>('POST', '/menus', requestBody),
    saveTexts: (
      menuId: string,
      language: LanguageCode,
      requestBody: MenuTextsRequestBody,
    ) =>
      send<undefined>('PUT', `/menus/${menuId}/texts/${language}`, requestBody),
    removeTexts: (menuId: string, language: LanguageCode) =>
      send<undefined>('DELETE', `/menus/${menuId}/texts/${language}`),
    move: (menuId: string, requestBody: MoveMenuRequestBody) =>
      send<undefined>('PUT', `/menus/${menuId}/sort-order`, requestBody),
    publish: (menuId: string) =>
      send<undefined>('POST', `/menus/${menuId}/publish`),
    unpublish: (menuId: string) =>
      send<undefined>('POST', `/menus/${menuId}/unpublish`),
    delete: (menuId: string) => send<undefined>('DELETE', `/menus/${menuId}`),
    restore: (menuId: string) =>
      send<undefined>('POST', `/menus/${menuId}/restore`),
  };
}
