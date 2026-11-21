import type { ApiClient, ApiResult } from '@menu-labs/shared/api';
import { goToAddress } from './go-to-address';

/**
 * Runs one edit-mode call; when the sign-in has ended — the API answers 401 — sends the
 * person to sign in again through the partner's SSO endpoint, carrying this restaurant's
 * address, as the admin does (SPEC-0002, FR27; ADR-0019). The answer comes back either
 * way, for the caller to stop on.
 */
export async function callOrSignIn<Data>(
  apiClient: ApiClient,
  call: (apiClient: ApiClient) => Promise<ApiResult<Data>>,
): Promise<ApiResult<Data>> {
  const result = await call(apiClient);
  if (result.outcome === 'error' && result.statusCode === 401) {
    const links = await apiClient.pages.getLinks();
    const signInUrl =
      links.outcome === 'success'
        ? links.data.restaurant?.signInUrl
        : undefined;
    if (signInUrl) {
      goToAddress(signInUrl);
    }
  }
  return result;
}
