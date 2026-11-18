import 'server-only';
import { createApiClient, type ApiClient } from '@menu-labs/shared/api';
import { cookies, headers } from 'next/headers';
import { languageCookieName, languageFromCookie } from '@/language/languages';
import { readServerSettings } from '@/settings/settings';

/**
 * The SDK's client for the page being built, on the server (ML-0018 planning): the API's
 * internal address, the address the guest opened as the request host, the page's language
 * for the texts — and none of the guest's cookies, since the server render asserts nobody
 * (ADR-0013, ADR-0023). `server-only` keeps it out of the browser's bundle.
 */
export async function serverApiClient(): Promise<ApiClient> {
  const settings = readServerSettings();
  const requestHost = (await headers()).get('host');
  if (!requestHost) {
    // Every HTTP/1.1 request has a Host; a request without one is not a guest's.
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
