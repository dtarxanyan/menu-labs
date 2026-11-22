import 'server-only';
import { createApiClient, type ApiClient } from '@menu-labs/shared/api';
import { cookies, headers } from 'next/headers';
import { languageCookieName, languageFromCookie } from '@/language/languages';
import { readServerSettings } from '@/settings/settings';

/**
 * The SDK's client for the page being built, on the server (react-dev.md, API
 * Integration; ML-0021): the API's internal address, the address the visitor opened as
 * the request host, the page's language — and no cookies, since the server render reads
 * only open endpoints. `server-only` keeps it out of the browser's bundle.
 */
export async function serverApiClient(): Promise<ApiClient> {
  const settings = readServerSettings();
  const requestHost = (await headers()).get('host');
  if (!requestHost) {
    // Every HTTP/1.1 request has a Host; a request without one is not a visitor's.
    throw new Error('The request names no host');
  }
  const language = languageFromCookie(
    (await cookies()).get(languageCookieName)?.value,
  );
  return createApiClient({
    apiAddress: settings.internalApiAddress,
    requestHostHeader: settings.requestHostHeader,
    requestHost,
    sendCookies: false,
    language,
  });
}
