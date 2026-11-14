import type { SessionData } from '@menu-labs/shared/api';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApiClient } from '@/api/api-client-context';
import { goToAddress } from './go-to-address';

/** The query parameter a one-time code arrives in — the API's `codeParameter`. */
export const codeParameter = 'code';

/** What the admin knows about who is signed in here, as it finds out. */
export type AdminSession =
  | { status: 'loading' }
  | { status: 'signedIn'; session: SessionData }
  | { status: 'leaving' }
  | { status: 'failed' };

// A session the API refuses: no sign-in here (401), or one with no role at this
// restaurant (403) — both go through the partner's SSO endpoint (SPEC-0001, FR15;
// ML-0010, decision 6).
const notSignedInHereStatuses = [401, 403];

/**
 * Arriving with a code, exchanges it, then takes it out of the address bar; then asks
 * who is signed in. Not signed in, or the code refused, it goes to sign in through the
 * partner's SSO endpoint, which brings the person back with a new code (SPEC-0001,
 * FR10, FR15).
 */
export function useAdminSession() {
  const apiClient = useApiClient();
  const [adminSession, setAdminSession] = useState<AdminSession>({
    status: 'loading',
  });
  // React runs effects twice in development; a code exchanged twice is refused the
  // second time (FR10) and would send the person to sign in — so it is sent once.
  const hasStarted = useRef(false);

  const goToSignIn = useCallback(async () => {
    // The restaurant's sign-in address is among its page links (ADR-0026); with no
    // restaurant block the address is not a restaurant's, and there is nowhere to go.
    const links = await apiClient.pages.getLinks();
    const signInUrl =
      links.outcome === 'success'
        ? links.data.restaurant?.signInUrl
        : undefined;
    if (!signInUrl) {
      setAdminSession({ status: 'failed' });
      return;
    }
    setAdminSession({ status: 'leaving' });
    goToAddress(signInUrl);
  }, [apiClient]);

  const load = useCallback(async () => {
    setAdminSession({ status: 'loading' });
    const code = takeCodeFromAddress();
    if (code) {
      const exchange = await apiClient.auth.exchange({ code });
      if (exchange.outcome === 'networkFailure') {
        setAdminSession({ status: 'failed' });
        return;
      }
      if (exchange.outcome === 'error') {
        // Used, expired, another restaurant's: the SSO endpoint gives a fresh one.
        await goToSignIn();
        return;
      }
    }
    const session = await apiClient.auth.getSession();
    if (session.outcome === 'success') {
      setAdminSession({ status: 'signedIn', session: session.data });
    } else if (
      session.outcome === 'error' &&
      notSignedInHereStatuses.includes(session.statusCode) &&
      // Refused right after a code was taken: the browser did not keep the cookies the
      // exchange set. Another trip through the SSO endpoint would bring another code
      // and end here again, for ever — so it stops and says so.
      !code
    ) {
      await goToSignIn();
    } else {
      setAdminSession({ status: 'failed' });
    }
  }, [apiClient, goToSignIn]);

  useEffect(() => {
    if (hasStarted.current) {
      return;
    }
    hasStarted.current = true;
    void load();
  }, [load]);

  /**
   * Signs out everywhere, then goes to sign in: the SSO endpoint, with no session left,
   * shows the partner's sign-in page (SPEC-0001, FR16). A 401 means the sign-in had
   * already ended — signed out on another device — so it goes there too.
   */
  const signOut = useCallback(async () => {
    setAdminSession({ status: 'leaving' });
    const signedOut = await apiClient.auth.signOut();
    if (
      signedOut.outcome === 'success' ||
      (signedOut.outcome === 'error' && signedOut.statusCode === 401)
    ) {
      await goToSignIn();
      return;
    }
    setAdminSession({ status: 'failed' });
  }, [apiClient, goToSignIn]);

  return { adminSession, tryAgain: load, signOut };
}

/** The code, if the address carries one — and the address without it from now on. */
function takeCodeFromAddress(): string | null {
  const address = new URL(window.location.href);
  const code = address.searchParams.get(codeParameter);
  if (code !== null) {
    address.searchParams.delete(codeParameter);
    // Replaced, not pushed: going back must not offer the used code again.
    window.history.replaceState(window.history.state, '', address);
  }
  return code;
}
