'use client';

import {
  apiAddressFromTemplate,
  createApiClient,
  type ApiClient,
} from '@menu-labs/shared/api';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useSettings } from '@/settings/settings-context';

/** Gives the app's one API client, made the first time it is asked for. */
export type GetApiClient = () => ApiClient;

export const ApiClientContext = createContext<GetApiClient | null>(null);

/**
 * The client needs the host the page is open on, which only the browser knows — and a
 * client component is rendered on the server too. So the client is made on first use,
 * which is always in the browser: a guest's table, or edit mode (ADR-0021).
 */
export function ApiClientProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const getApiClient = useMemo(() => {
    let apiClient: ApiClient | undefined;
    return () => {
      const pageHost = window.location.hostname;
      apiClient ??= createApiClient({
        apiAddress: apiAddressFromTemplate(
          settings.apiAddressTemplate,
          pageHost,
        ),
        requestHostHeader: settings.requestHostHeader,
        requestHost: pageHost,
        sendCookies: true,
      });
      return apiClient;
    };
  }, [settings]);
  return (
    <ApiClientContext.Provider value={getApiClient}>
      {children}
    </ApiClientContext.Provider>
  );
}

export function useApiClient(): GetApiClient {
  const getApiClient = useContext(ApiClientContext);
  if (!getApiClient) {
    throw new Error('useApiClient is used outside ApiClientProvider');
  }
  return getApiClient;
}
