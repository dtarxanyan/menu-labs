import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { ApiClientProvider } from '@/api/api-client-context';
import { readBrowserSettings } from '@/settings/settings';
import { SettingsProvider } from '@/settings/settings-context';
import { CurrentSpotProvider } from '@/spot/current-spot-context';
import './global.css';

// Proves this app reaches `shared` through the workspace package, never a relative
// path (ML-0001). A re-export, because an unused import fails `noUnusedLocals`.
export type { SharedTypeCheck } from '@menu-labs/shared';

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Every page is rendered per request — with this request's settings, address and
  // language, never the build machine's — and nothing is cached (SPEC-0002, FR13).
  await connection();
  const language = await getLocale();
  return (
    <html lang={language}>
      <body>
        <NextIntlClientProvider>
          {/* For the calls from the browser: edit mode's, and a guest's page's two — may they
              edit here, and which table are they at. */}
          <SettingsProvider settings={readBrowserSettings()}>
            <ApiClientProvider>
              <CurrentSpotProvider>{children}</CurrentSpotProvider>
            </ApiClientProvider>
          </SettingsProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
