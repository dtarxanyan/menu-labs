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
