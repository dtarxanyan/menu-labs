'use client';

import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';

function Loading() {
  const translate = useTranslations('editing');
  return (
    <p className="mx-auto max-w-[640px] px-4 py-8 text-muted-foreground">
      {translate('loading')}
    </p>
  );
}

/**
 * Edit mode, in a chunk of its own, fetched only when it opens: a guest's browser never
 * downloads the editing tools (SPEC-0002, FR19; ML-0019 planning).
 */
export const EditModeLoader = dynamic(
  () => import('./edit-mode').then((module) => module.EditMode),
  { ssr: false, loading: Loading },
);
