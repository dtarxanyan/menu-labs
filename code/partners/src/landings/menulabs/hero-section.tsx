import { Button } from '@menu-labs/shared/ui/components/button';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { JoinButton } from './join-state';
import { MenuLanguageDemo } from './menu-language-demo';
import { PageWidth } from './page-width';

/** The phrase of a text the page shows in red, as the mock-up does. */
function accent(chunks: ReactNode) {
  return <em className="text-(--pomegranate) not-italic">{chunks}</em>;
}

/**
 * The first screen (SPEC-0002, FR34): what the product is, "Start free", and the demo of
 * a menu that switches language.
 */
export function HeroSection() {
  const translate = useTranslations('landing.hero');
  return (
    <section className="overflow-hidden pt-[clamp(40px,7vw,88px)] pb-10">
      <PageWidth className="grid items-center gap-12 min-[900px]:grid-cols-[1.02fr_1fr]">
        <div className="grid min-w-0 gap-[22px]">
          <span className="text-xs leading-none font-bold tracking-[0.12em] text-(--pomegranate) uppercase">
            {translate('eyebrow')}
          </span>
          <h1 className="text-[clamp(30px,4.4vw,52px)] leading-[1.08] font-extrabold">
            {translate.rich('title', { accent })}
          </h1>
          <p className="max-w-[60ch] text-lg text-(--ink-soft)">
            {translate('lede')}
          </p>
          <div className="flex flex-wrap gap-3">
            <JoinButton
              tab="signUp"
              className="h-[52px] rounded-full px-6 text-base font-bold shadow-(--shadow-cta)"
            >
              {translate('startFree')}
            </JoinButton>
            <Button
              asChild
              variant="secondary"
              className="h-[52px] rounded-full px-6 text-base font-bold"
            >
              <a href="#ai">{translate('seeHow')}</a>
            </Button>
          </div>
          <ul className="m-0 flex list-none flex-wrap gap-x-[18px] gap-y-2 p-0 text-sm font-semibold text-(--ink-soft)">
            {(['noCommission', 'noApp', 'languages'] as const).map(
              (promise) => (
                <li
                  key={promise}
                  className="before:mr-1.5 before:font-extrabold before:text-(--mint) before:content-['✓']"
                >
                  {translate.rich(`promises.${promise}`, { accent })}
                </li>
              ),
            )}
          </ul>
        </div>
        <MenuLanguageDemo />
      </PageWidth>
    </section>
  );
}
