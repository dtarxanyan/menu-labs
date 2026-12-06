import type { StaffMenu, StaffSpotsData } from '@menu-labs/shared/api';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  const latestRead = useRef(0);

  const reload = useCallback(async () => {
    latestRead.current += 1;
    const thisRead = latestRead.current;
    const [list, menus, links] = await Promise.all([
      apiClient.staff.spots.list(),
      apiClient.staff.menus.list(),
      apiClient.pages.getLinks(),
    ]);
    // Two reads can overlap — a save's and a failure's. An older one answering last
    // would put back the list the newer one replaced, so only the newest counts.
    if (thisRead !== latestRead.current) {
      return;
    }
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
