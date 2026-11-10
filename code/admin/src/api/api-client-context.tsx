import {
  apiAddressFromTemplate,
  createApiClient,
  type ApiClient,
} from '@menu-labs/shared/api';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useSettings } from '@/settings/settings-context';

export const ApiClientContext = createContext<ApiClient | null>(null);

/**
 * The admin's one API client (ADR-0021). The admin renders only in the browser, so the
 * client is made at once from the settings and the restaurant's host the page is on.
 */
export function ApiClientProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const apiClient = useMemo(() => {
    const pageHost = window.location.hostname;
    return createApiClient({
      apiAddress: apiAddressFromTemplate(settings.apiAddressTemplate, pageHost),
      requestHostHeader: settings.requestHostHeader,
      requestHost: pageHost,
      sendCookies: true,
    });
  }, [settings]);
  return (
    <ApiClientContext.Provider value={apiClient}>
      {children}
    </ApiClientContext.Provider>
  );
}

export function useApiClient(): ApiClient {
  const apiClient = useContext(ApiClientContext);
  if (!apiClient) {
    throw new Error('useApiClient is used outside ApiClientProvider');
  }
  return apiClient;
}
