import { useEffect, useState } from 'react';
import { useApiClient } from '@/api/api-client-context';

/**
 * The restaurant's home page, where its menus are edited, from its page links
 * (ADR-0026) — asked once signed in; null until then, or when the links have none
 * (SPEC-0002, FR36).
 */
export function useMenuAddress(signedIn: boolean): string | null {
  const apiClient = useApiClient();
  const [menuAddress, setMenuAddress] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn) {
      return;
    }
    let current = true;
    void apiClient.pages.getLinks().then((links) => {
      if (current && links.outcome === 'success') {
        setMenuAddress(links.data.restaurant?.homeUrl ?? null);
      }
    });
    return () => {
      current = false;
    };
  }, [apiClient, signedIn]);

  return menuAddress;
}
