import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/language/language-switcher';

/**
 * The 404 page of the guest's pages: an unknown or unpublished restaurant, an unpublished,
 * deleted or unknown menu — one plain page for all, so a guest cannot tell which (SPEC-0002,
 * FR16, FR33), in the page's language, with the way to the partner's page when known.
 */
export function NotFoundView({
  partnerHomeAddress,
}: {
  partnerHomeAddress: string | null;
}) {
  const translate = useTranslations('not-found');
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col px-4">
      <div className="flex min-h-12 items-center justify-end pt-3">
        <LanguageSwitcher />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 pb-24 text-center">
        <h1 className="text-6xl font-bold tracking-tight">404</h1>
        <p className="text-muted-foreground">{translate('pageNotFound')}</p>
        {partnerHomeAddress && (
          <a
            href={partnerHomeAddress}
            className="mt-2 rounded-full border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
          >
            {translate('toPartnerPage')}
          </a>
        )}
      </div>
    </main>
  );
}
