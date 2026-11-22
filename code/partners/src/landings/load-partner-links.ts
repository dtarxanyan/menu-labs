import type { ApiClient, PartnerPageLinks } from '@menu-labs/shared/api';

/**
 * The partner's name and the addresses of its pages, for its landing page (SPEC-0002,
 * FR34). The page cannot be drawn without them, so any failure is a fault, for
 * `error.tsx`.
 */
export async function loadPartnerLinks(
  apiClient: ApiClient,
): Promise<PartnerPageLinks> {
  const result = await apiClient.pages.getLinks();
  if (result.outcome !== 'success') {
    throw new Error(
      `The partner's page links could not be read: ${
        result.outcome === 'error' ? result.statusCode : 'no answer'
      }`,
    );
  }
  return result.data.partner;
}
