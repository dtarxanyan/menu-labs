import type { ApiClient } from '@menu-labs/shared/api';

/**
 * The partner's page, for the 404 page's link (SPEC-0002, FR33) — answered on an address
 * naming no restaurant too (ML-0018). Null when it cannot be had: the 404 page then shows
 * without the link rather than fail.
 */
export async function loadPartnerHomeAddress(
  apiClient: ApiClient,
): Promise<string | null> {
  const result = await apiClient.pages.getLinks();
  return result.outcome === 'success' ? result.data.partner.homeUrl : null;
}
