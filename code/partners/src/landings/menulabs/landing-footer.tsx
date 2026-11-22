import { useTranslations } from 'next-intl';
import { languages } from '@/language/languages';
import { MenulabsLogo } from './menulabs-logo';
import { PageWidth } from './page-width';

/** The footer: the logo, "© <the partner's name>" (SPEC-0002, FR34), the languages. */
export function LandingFooter({ partnerName }: { partnerName: string }) {
  const translate = useTranslations('landing.footer');
  const translateCommon = useTranslations('common');
  return (
    <footer className="border-t border-(--line) py-7 text-sm text-(--ink-soft)">
      <PageWidth className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <span className="flex items-center gap-3">
          <MenulabsLogo />
          <span>{translate('copyright', { name: partnerName })}</span>
        </span>
        <span>
          {languages
            .map((language) => translateCommon(`languageNames.${language}`))
            .join(' · ')}
        </span>
      </PageWidth>
    </footer>
  );
}
