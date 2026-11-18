'use client';

import { Button } from '@menu-labs/shared/ui/components/button';
import { useTranslations } from 'next-intl';

/** A bug while rendering a page, not an API answer (react-dev.md, Error Handling). */
export default function ErrorPage({ reset }: { reset: () => void }) {
  const translate = useTranslations('common.errorPage');
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 p-8 text-center">
      <h1 className="text-xl font-semibold">{translate('title')}</h1>
      <Button onClick={reset}>{translate('tryAgain')}</Button>
    </main>
  );
}
