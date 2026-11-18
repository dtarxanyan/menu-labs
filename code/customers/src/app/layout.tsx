import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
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
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
