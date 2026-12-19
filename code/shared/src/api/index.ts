// The frontends' API SDK, `@menu-labs/shared/api` (ADR-0021). The backend may import
// only types from here (`import type`). Its files reach each other by package path, as
// shadcn's do: Turbopack does not map `./client.js` to `client.ts` inside a package,
// and the backend's `nodenext` check needs an extension on a relative path.
export {
  apiAddressFromTemplate,
  createApiClient,
  pageHostPlaceholder,
} from '@menu-labs/shared/api/client';
export type {
  ApiClient,
  ApiClientOptions,
  ApiResult,
  HttpMethod,
  SendToApi,
} from '@menu-labs/shared/api/client';
export type {
  ApiErrorBody,
  ApiErrorCode,
  FieldErrors,
} from '@menu-labs/shared/api/errors';
export type {
  ExchangeRequestBody,
  RedirectData,
  SessionData,
  SignInRequestBody,
  SignUpRequestBody,
} from '@menu-labs/shared/api/auth/auth-types';
export type {
  PageLinksData,
  PartnerPageLinks,
  RestaurantPageLinks,
} from '@menu-labs/shared/api/pages/pages-types';
export type { AllowedActionsData } from '@menu-labs/shared/api/rbac/rbac-types';
export type { LanguageCode } from '@menu-labs/shared/api/language';
export type {
  CategoryHiddenReason,
  CreatedMenuData,
  CreateMenuRequestBody,
  DeletedMenusData,
  DishHiddenReason,
  GuestMenuCategory,
  GuestMenuData,
  GuestMenuDish,
  GuestMenusData,
  LocalizedTexts,
  MenuTexts,
  MenuTextsData,
  MenuTextsRequestBody,
  MoveMenuRequestBody,
  StaffMenu,
  StaffMenuCategory,
  StaffMenuData,
  StaffMenuDish,
  StaffMenusData,
} from '@menu-labs/shared/api/menus/menus-types';
export type {
  CategoryTextsData,
  CategoryTextsRequestBody,
  CreateCategoryRequestBody,
  CreatedRecordData,
  DeletedCategoriesData,
  MenuLink,
  MoveCategoryInMenuRequestBody,
  StaffCategoriesData,
  StaffCategory,
  TimeWindow,
  TimeWindowRequestBody,
} from '@menu-labs/shared/api/menus/categories-types';
export type {
  CreateDishRequestBody,
  DeletedDishesData,
  DishPriceRequestBody,
  DishTextsData,
  DishTextsRequestBody,
  MoveDishInCategoryRequestBody,
  StaffDish,
  StaffDishesData,
} from '@menu-labs/shared/api/menus/dishes-types';
export type {
  ComponentKind,
  ComponentVariantName,
  ComponentVariants,
} from '@menu-labs/shared/api/menus/component-variants-types';
export type {
  AttachImageRequestBody,
  CreatedImageData,
  ImageAddresses,
  ImageProportion,
  ImageProportions,
} from '@menu-labs/shared/api/images/images-types';
export type {
  CreateAreaRequestBody,
  CreateSpotsRequestBody,
  CreatedSpotsData,
  CurrentSpotData,
  MoveAreaSpotsRequestBody,
  MoveSpotRequestBody,
  RenameAreaRequestBody,
  SetMenuRequestBody,
  SpotMenu,
  SpotMenuSource,
  StaffArea,
  StaffSpot,
  StaffSpotCard,
  StaffSpotCardsData,
  StaffSpotsData,
} from '@menu-labs/shared/api/spots/spots-types';
