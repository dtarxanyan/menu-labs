import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { ApiClientProvider } from '@/api/api-client-context';
import { LanguageSwitcher } from '@/language/language-switcher';
import { readBrowserSettings } from '@/settings/settings';
import { SettingsProvider } from '@/settings/settings-context';
import './global.css';

// Proves this app reaches `shared` through the workspace package, never a relative
// path (ML-0001). A re-export, because an unused import fails `noUnusedLocals`.
export type { SharedTypeCheck } from '@menu-labs/shared';

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // The settings differ by environment and one build runs in all of them, so every page
  // is rendered per request, never at build time with the build machine's values.
  await connection();
  const language = await getLocale();
  return (
    <html lang={language}>
      <body>
        <NextIntlClientProvider>
          <SettingsProvider settings={readBrowserSettings()}>
            <ApiClientProvider>
              <header className="flex justify-end p-4">
                <LanguageSwitcher />
              </header>
              {children}
            </ApiClientProvider>
          </SettingsProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
