'use client';

import type { CurrentSpotData } from '@menu-labs/shared/api';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useApiClient } from '@/api/api-client-context';

type CurrentSpot = CurrentSpotData['spot'];

const CurrentSpotContext = createContext<CurrentSpot>(null);

/**
 * The guest's table in this restaurant, asked once per page load and in the browser: the
 * server render sends no cookie, so it knows no guest (SPEC-0003, FR20). It stands above
 * the pages, so going in and out of edit mode neither asks again nor drops the table. No
 * answer is the same as no table: a guest reads the menu without it.
 */
export function CurrentSpotProvider({ children }: { children: ReactNode }) {
  const getApiClient = useApiClient();
  const [currentSpot, setCurrentSpot] = useState<CurrentSpot>(null);

  useEffect(() => {
    let current = true;
    getApiClient()
      .public.spots.current()
      .then((result) => {
        if (current && result.outcome === 'success') {
          setCurrentSpot(result.data.spot);
        }
      });
    return () => {
      current = false;
    };
  }, [getApiClient]);

  return (
    <CurrentSpotContext.Provider value={currentSpot}>
      {children}
    </CurrentSpotContext.Provider>
  );
}

/** The guest's table here, or null: none, another restaurant's, or not known yet. */
export function useCurrentSpot(): CurrentSpot {
  return useContext(CurrentSpotContext);
}
