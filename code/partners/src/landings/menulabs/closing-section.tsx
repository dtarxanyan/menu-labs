import { useTranslations } from 'next-intl';
import { JoinButton } from './join-state';
import { PageWidth } from './page-width';
import { SectionTitle } from './section-parts';

/** The closing call (SPEC-0002, FR34; the mock-up): one line, one button. */
export function ClosingSection() {
  const translate = useTranslations('landing.closing');
  return (
    <section
      aria-labelledby="closing-title"
      className="menulabs-dark py-(--section-space) text-center"
    >
      <PageWidth className="grid justify-items-center gap-[22px]">
        <SectionTitle id="closing-title" className="max-w-[20ch]">
          {translate('title')}
        </SectionTitle>
        <p className="max-w-[52ch] text-(--on-night-soft)">
          {translate('text')}
        </p>
        <JoinButton
          tab="signUp"
          className="h-[52px] rounded-full px-6 text-base font-bold shadow-(--shadow-cta)"
        >
          {translate('startFree')}
        </JoinButton>
      </PageWidth>
    </section>
  );
}
