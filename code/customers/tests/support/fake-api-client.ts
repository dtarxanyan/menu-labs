import type { ApiClient, ApiResult } from '@menu-labs/shared/api';

/**
 * A client whose guest-page functions are `vi.fn()`, for the load functions' tests: each
 * answers what the test says (react-dev.md, Testing — mocking the API).
 */
export function fakeApiClient() {
  const apiClient = {
    public: {
      menus: { list: vi.fn(), find: vi.fn() },
      spots: { current: vi.fn() },
    },
    pages: { getLinks: vi.fn() },
    rbac: { getAllowedActions: vi.fn() },
    staff: {
      menus: {
        list: vi.fn(),
        find: vi.fn(),
        publish: vi.fn(),
        unpublish: vi.fn(),
        getTexts: vi.fn(),
        create: vi.fn(),
        saveTexts: vi.fn(),
        removeTexts: vi.fn(),
        move: vi.fn(),
      },
      dishes: {
        list: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
        getTexts: vi.fn(),
        create: vi.fn(),
        saveTexts: vi.fn(),
        removeTexts: vi.fn(),
        setPrice: vi.fn(),
        setImage: vi.fn(),
      },
      images: { create: vi.fn() },
      categories: {
        list: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
        getTexts: vi.fn(),
        create: vi.fn(),
        saveTexts: vi.fn(),
        removeTexts: vi.fn(),
        setTimeWindow: vi.fn(),
        clearTimeWindow: vi.fn(),
        setImage: vi.fn(),
      },
      menuCategories: {
        add: vi.fn(),
        remove: vi.fn(),
        move: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
        setTimeWindow: vi.fn(),
        clearTimeWindow: vi.fn(),
      },
      categoryDishes: { add: vi.fn(), remove: vi.fn(), move: vi.fn() },
      restaurant: { publish: vi.fn(), unpublish: vi.fn() },
    },
  };
  return {
    apiClient: apiClient as unknown as ApiClient,
    ...apiClient,
  };
}

/** The API's answer with data. */
export function succeeded<Data>(data: Data): ApiResult<Data> {
  return { outcome: 'success', data };
}

/** The API's error answer. */
export function failed(statusCode: number): ApiResult<never> {
  return {
    outcome: 'error',
    statusCode,
    message: statusCode === 404 ? 'notFound' : 'internalError',
  };
}
