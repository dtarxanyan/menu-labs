import type { ApiClient } from '@menu-labs/shared/api';
import type { ReactNode } from 'react';
import { ApiClientContext } from '@/api/api-client-context';

/** A client whose every function is a `vi.fn()`, for a test to answer as it needs. */
export function createFakeApiClient() {
  return {
    auth: {
      signUp: vi.fn<ApiClient['auth']['signUp']>(),
      signIn: vi.fn<ApiClient['auth']['signIn']>(),
      exchange: vi.fn<ApiClient['auth']['exchange']>(),
      getSession: vi.fn<ApiClient['auth']['getSession']>(),
      signOut: vi.fn<ApiClient['auth']['signOut']>(),
    },
    menus: {
      getGuestMenus: vi.fn<ApiClient['menus']['getGuestMenus']>(),
      getStaffMenus: vi.fn<ApiClient['menus']['getStaffMenus']>(),
      getDeletedMenus: vi.fn<ApiClient['menus']['getDeletedMenus']>(),
      getTexts: vi.fn<ApiClient['menus']['getTexts']>(),
      create: vi.fn<ApiClient['menus']['create']>(),
      saveTexts: vi.fn<ApiClient['menus']['saveTexts']>(),
      removeTexts: vi.fn<ApiClient['menus']['removeTexts']>(),
      move: vi.fn<ApiClient['menus']['move']>(),
      publish: vi.fn<ApiClient['menus']['publish']>(),
      unpublish: vi.fn<ApiClient['menus']['unpublish']>(),
      delete: vi.fn<ApiClient['menus']['delete']>(),
      restore: vi.fn<ApiClient['menus']['restore']>(),
    },
    pages: {
      getLinks: vi.fn<ApiClient['pages']['getLinks']>(),
    },
    rbac: {
      getAllowedActions: vi.fn<ApiClient['rbac']['getAllowedActions']>(),
    },
    restaurant: {
      publish: vi.fn<ApiClient['restaurant']['publish']>(),
      unpublish: vi.fn<ApiClient['restaurant']['unpublish']>(),
    },
  } satisfies ApiClient;
}

export type FakeApiClient = ReturnType<typeof createFakeApiClient>;

/** Hands the fake client to the components inside, through the app's own context. */
export function FakeApiClientProvider({
  apiClient,
  children,
}: {
  apiClient: FakeApiClient;
  children: ReactNode;
}) {
  return (
    <ApiClientContext.Provider value={() => apiClient}>
      {children}
    </ApiClientContext.Provider>
  );
}
