import type { StaffMenu, StaffSpotsData } from '@menu-labs/shared/api';
import { useCallback, useEffect, useState } from 'react';
import { useApiClient } from '@/api/api-client-context';

/** Everything the page draws, read together. */
export type TablesData = {
  list: StaffSpotsData;
  /** The restaurant's menus not deleted, to pick from and to tell what a scan opens. */
  restaurantMenus: StaffMenu[];
  /** The restaurant's home page, to link a menu to; null when the links have none. */
  homeUrl: string | null;
};

export type TablesState =
  | { status: 'loading' }
  | { status: 'loaded'; data: TablesData }
  | { status: 'failed' };

/**
 * Reads the areas and tables, the menus and the home page; `reload` reads them again
 * after every save, so the page shows only what is stored (ML-0029, decision 3). While it
 * reads again, the page keeps what it shows.
 */
export function useTables() {
  const apiClient = useApiClient();
  const [tables, setTables] = useState<TablesState>({ status: 'loading' });

  const reload = useCallback(async () => {
    const [list, menus, links] = await Promise.all([
      apiClient.staff.spots.list(),
      apiClient.staff.menus.list(),
      apiClient.pages.getLinks(),
    ]);
    if (
      list.outcome !== 'success' ||
      menus.outcome !== 'success' ||
      links.outcome !== 'success'
    ) {
      setTables({ status: 'failed' });
      return;
    }
    setTables({
      status: 'loaded',
      data: {
        list: list.data,
        restaurantMenus: menus.data.menus,
        homeUrl: links.data.restaurant?.homeUrl ?? null,
      },
    });
  }, [apiClient]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const tryAgain = useCallback(async () => {
    setTables({ status: 'loading' });
    await reload();
  }, [reload]);

  return { tables, reload, tryAgain };
}
