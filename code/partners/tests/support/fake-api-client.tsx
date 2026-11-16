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
    pages: {
      getLinks: vi.fn<ApiClient['pages']['getLinks']>(),
    },
    rbac: {
      getAllowedActions: vi.fn<ApiClient['rbac']['getAllowedActions']>(),
    },
    public: {
      menus: {
        list: vi.fn<ApiClient['public']['menus']['list']>(),
      },
    },
    staff: {
      menus: {
        list: vi.fn<ApiClient['staff']['menus']['list']>(),
        listDeleted: vi.fn<ApiClient['staff']['menus']['listDeleted']>(),
        getTexts: vi.fn<ApiClient['staff']['menus']['getTexts']>(),
        create: vi.fn<ApiClient['staff']['menus']['create']>(),
        saveTexts: vi.fn<ApiClient['staff']['menus']['saveTexts']>(),
        removeTexts: vi.fn<ApiClient['staff']['menus']['removeTexts']>(),
        move: vi.fn<ApiClient['staff']['menus']['move']>(),
        publish: vi.fn<ApiClient['staff']['menus']['publish']>(),
        unpublish: vi.fn<ApiClient['staff']['menus']['unpublish']>(),
        delete: vi.fn<ApiClient['staff']['menus']['delete']>(),
        restore: vi.fn<ApiClient['staff']['menus']['restore']>(),
      },
      restaurant: {
        publish: vi.fn<ApiClient['staff']['restaurant']['publish']>(),
        unpublish: vi.fn<ApiClient['staff']['restaurant']['unpublish']>(),
      },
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
