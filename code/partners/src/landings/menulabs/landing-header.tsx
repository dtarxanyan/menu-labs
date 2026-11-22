import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/language/language-switcher';
import { JoinButton } from './join-state';
import { MenulabsLogo } from './menulabs-logo';
import { PageWidth } from './page-width';

/** The sections the header links to, in the page's order. */
const sectionLinks = [
  { id: 'ai', text: 'ai' },
  { id: 'marketing', text: 'marketing' },
  { id: 'staff', text: 'staff' },
  { id: 'qr', text: 'qr' },
  { id: 'prices', text: 'prices' },
] as const;

/** The sticky header: the logo, the sections, the language and "Sign in". */
export function LandingHeader() {
  const translate = useTranslations('landing.header');
  return (
    <header className="sticky top-[env(safe-area-inset-top,0px)] z-20 border-b border-(--line) bg-(--paper)/92 backdrop-blur-md">
      <PageWidth className="flex h-[60px] items-center gap-5">
        <a href="#top" aria-label={translate('toTop')} className="no-underline">
          <MenulabsLogo wordOnPhones={false} />
        </a>
        <nav
          aria-label={translate('sections')}
          className="ml-3 hidden gap-[22px] lg:flex"
        >
          {sectionLinks.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className="font-semibold text-(--ink-soft) no-underline hover:text-(--ink)"
            >
              {translate(`links.${link.text}`)}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2.5">
          <LanguageSwitcher display="flag" />
          <JoinButton
            tab="signIn"
            variant="secondary"
            className="h-[42px] rounded-full px-[18px] text-sm font-bold"
          >
            {translate('signIn')}
          </JoinButton>
        </div>
      </PageWidth>
    </header>
  );
}
