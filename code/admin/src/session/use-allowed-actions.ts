import { useCallback, useEffect, useRef, useState } from 'react';
import { useApiClient } from '@/api/api-client-context';

/** What the person may do at this restaurant, as the admin finds out (ADR-0022). */
export type AllowedActions =
  | { status: 'loading' }
  | { status: 'loaded'; actions: string[] }
  | { status: 'failed' };

/**
 * Asks once, after sign-in, which actions the person may perform here — named
 * `<controller>.<method>`, as the API's routes are. The admin shows a link or a page only
 * with its action; the API still refuses every route by itself.
 */
export function useAllowedActions(signedIn: boolean) {
  const apiClient = useApiClient();
  const [allowedActions, setAllowedActions] = useState<AllowedActions>({
    status: 'loading',
  });
  // Asked once: the client is made again when the language changes, and asking again
  // then would show "Loading…" in place of the page for nothing.
  const hasStarted = useRef(false);

  const load = useCallback(async () => {
    setAllowedActions({ status: 'loading' });
    const answer = await apiClient.rbac.getAllowedActions();
    setAllowedActions(
      answer.outcome === 'success'
        ? { status: 'loaded', actions: answer.data.actions }
        : { status: 'failed' },
    );
  }, [apiClient]);

  useEffect(() => {
    if (!signedIn || hasStarted.current) {
      return;
    }
    hasStarted.current = true;
    void load();
  }, [signedIn, load]);

  return { allowedActions, tryAgain: load };
}
