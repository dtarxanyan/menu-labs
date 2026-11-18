import type { ApiClient, GuestMenusData } from '@menu-labs/shared/api';

/**
 * The restaurant's home page from the API — its name, published menus and variants — or
 * null when it answers 404: an unknown or unpublished restaurant, which the page turns into
 * the 404 page (SPEC-0002, FR13, FR16). Any other failure is a fault, for `error.tsx`.
 */
export async function loadHomePage(
  apiClient: ApiClient,
): Promise<GuestMenusData | null> {
  const result = await apiClient.public.menus.list();
  if (result.outcome === 'success') {
    return result.data;
  }
  if (result.outcome === 'error' && result.statusCode === 404) {
    return null;
  }
  throw new Error(
    `The home page could not be read: ${
      result.outcome === 'error' ? result.statusCode : 'no answer'
    }`,
  );
}
