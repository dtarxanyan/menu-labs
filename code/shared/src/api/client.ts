import { authApi } from '@menu-labs/shared/api/auth/auth-api';
import type { LanguageCode } from '@menu-labs/shared/api/language';
import { pagesApi } from '@menu-labs/shared/api/pages/pages-api';
import { publicMenusApi } from '@menu-labs/shared/api/public/menus-api';
import { publicSpotsApi } from '@menu-labs/shared/api/public/spots-api';
import { rbacApi } from '@menu-labs/shared/api/rbac/rbac-api';
import { staffAreasApi } from '@menu-labs/shared/api/staff/areas-api';
import { staffCategoriesApi } from '@menu-labs/shared/api/staff/categories-api';
import { staffCategoryDishesApi } from '@menu-labs/shared/api/staff/category-dishes-api';
import { staffDishesApi } from '@menu-labs/shared/api/staff/dishes-api';
import { staffImagesApi } from '@menu-labs/shared/api/staff/images-api';
import { staffMenuCategoriesApi } from '@menu-labs/shared/api/staff/menu-categories-api';
import { staffMenusApi } from '@menu-labs/shared/api/staff/menus-api';
import { staffRestaurantApi } from '@menu-labs/shared/api/staff/restaurant-api';
import { staffSpotsApi } from '@menu-labs/shared/api/staff/spots-api';
import type {
  ApiErrorBody,
  ApiErrorCode,
  FieldErrors,
} from '@menu-labs/shared/api/errors';

/**
 * Everything the client needs, given by the app that creates it: the SDK reads no
 * setting, `window` or environment of its own, so it runs in a browser and on a server
 * alike (ADR-0021).
 */
export type ApiClientOptions = {
  /** The API's address, ready to use — `http://menulabs.localhost:3000/api`. */
  apiAddress: string;
  /** The header every call names its address in — the setting REQUEST_HOST_HEADER. */
  requestHostHeader: string;
  /** The address the person has open (ADR-0016). */
  requestHost: string;
  /** A browser app: true, so the API's cookies go with the call and come back. */
  sendCookies: boolean;
  /**
   * The language the page is in, sent as `Accept-Language`: the API answers every text
   * in it, else in the restaurant's (nest-dev.md, Texts in several languages). None
   * sends no header.
   */
  language?: LanguageCode;
};

/** What a call came back with — the two shapes the API answers in, or no answer at all. */
export type ApiResult<Data> =
  | { outcome: 'success'; data: Data }
  | {
      outcome: 'error';
      statusCode: number;
      message?: ApiErrorCode;
      fields?: FieldErrors;
    }
  | { outcome: 'networkFailure' };

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** Sends one call; each module's functions are built on it. */
export type SendToApi = <Data>(
  method: HttpMethod,
  path: string,
  requestBody?: unknown,
) => Promise<ApiResult<Data>>;

/** The place in an API_ADDRESS_TEMPLATE that the page's host fills. */
export const pageHostPlaceholder = '{pageHost}';

/** A browser app's API address: its template, with the host the page is open on. */
export function apiAddressFromTemplate(
  template: string,
  pageHost: string,
): string {
  return template.replaceAll(pageHostPlaceholder, pageHost);
}

/** One client per app, with a group of functions per API module. */
export function createApiClient(options: ApiClientOptions) {
  const send = createSender(options);
  return {
    auth: authApi(send),
    pages: pagesApi(send),
    rbac: rbacApi(send),
    // By audience, as the paths are (ADR-0028); the shared groups above have none.
    public: { menus: publicMenusApi(send), spots: publicSpotsApi(send) },
    staff: {
      menus: staffMenusApi(send),
      categories: staffCategoriesApi(send),
      menuCategories: staffMenuCategoriesApi(send),
      dishes: staffDishesApi(send),
      categoryDishes: staffCategoryDishesApi(send),
      images: staffImagesApi(send),
      restaurant: staffRestaurantApi(send),
      spots: staffSpotsApi(send),
      areas: staffAreasApi(send),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

function createSender(options: ApiClientOptions): SendToApi {
  return async <Data>(
    method: HttpMethod,
    path: string,
    requestBody?: unknown,
  ): Promise<ApiResult<Data>> => {
    let response: Response;
    try {
      response = await fetch(`${options.apiAddress}${path}`, {
        method,
        headers: {
          ...(requestBody === undefined
            ? {}
            : { 'content-type': 'application/json' }),
          [options.requestHostHeader]: options.requestHost,
          ...(options.language === undefined
            ? {}
            : { 'accept-language': options.language }),
        },
        credentials: options.sendCookies ? 'include' : 'omit',
        body:
          requestBody === undefined ? undefined : JSON.stringify(requestBody),
      });
    } catch {
      return { outcome: 'networkFailure' };
    }

    // A 204 has no body (api-contracts.md): `exchange`, `sign-out` and every edit of a
    // menu answer with one.
    if (response.status === noContentStatus) {
      return { outcome: 'success', data: undefined as Data };
    }
    const responseBody = await readJson(response);
    if (response.ok && isSuccessBody<Data>(responseBody)) {
      return { outcome: 'success', data: responseBody.data };
    }
    // Anything else — the API's error body, or one that is not the API's, such as a
    // proxy's page — is an error; with no code, the app shows "Something went wrong".
    const errorBody = isObject(responseBody) ? responseBody : {};
    return {
      outcome: 'error',
      statusCode: response.status,
      // Passed on as the API sent it. A code this SDK does not list yet still arrives
      // typed as one; the apps have no text for it and show "Something went wrong".
      message:
        typeof errorBody.message === 'string'
          ? (errorBody.message as ApiErrorBody['message'])
          : undefined,
      fields: isObject(errorBody.fields)
        ? (errorBody.fields as FieldErrors)
        : undefined,
    };
  };
}

const noContentStatus = 204;

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSuccessBody<Data>(body: unknown): body is { data: Data } {
  return isObject(body) && 'data' in body;
}
