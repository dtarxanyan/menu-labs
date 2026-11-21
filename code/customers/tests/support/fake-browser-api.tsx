import type { ApiClient } from '@menu-labs/shared/api';
import type { ReactNode } from 'react';
import { ApiClientContext } from '@/api/api-client-context';

/** The browser's client given to the components under test, as the app's context does. */
export function WithApiClient({
  apiClient,
  children,
}: {
  apiClient: ApiClient;
  children: ReactNode;
}) {
  return (
    <ApiClientContext.Provider value={() => apiClient}>
      {children}
    </ApiClientContext.Provider>
  );
}
