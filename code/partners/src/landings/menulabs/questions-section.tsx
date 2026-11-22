import { useTranslations } from 'next-intl';
import { PageWidth } from './page-width';
import { SectionTitle } from './section-parts';

const questions = [
  'install',
  'price',
  'runsOut',
  'languages',
  'launch',
  'kitchenScreen',
] as const;

/** The questions (SPEC-0002, FR34; the mock-up), every answer open (developer, 2026-11-23). */
export function QuestionsSection() {
  const translate = useTranslations('landing.faq');
  return (
    <section
      aria-labelledby="faq-title"
      className="bg-(--paper) py-(--section-space)"
    >
      <PageWidth>
        <div className="mb-(--head-space) grid justify-items-center text-center">
          <SectionTitle id="faq-title">{translate('title')}</SectionTitle>
        </div>
        <div className="mx-auto grid max-w-[820px] gap-3">
          {questions.map((question) => (
            <details
              key={question}
              open
              className="group rounded-[14px] border border-(--line) bg-(--paper) px-[18px] py-1"
            >
              <summary className="flex cursor-pointer list-none justify-between gap-3 py-3.5 text-[17px] font-extrabold [&::-webkit-details-marker]:hidden">
                {translate(`items.${question}.question`)}
                <span
                  aria-hidden="true"
                  className="font-(family-name:--font-display) text-[22px] leading-none font-bold text-(--pomegranate) group-open:hidden"
                >
                  +
                </span>
                <span
                  aria-hidden="true"
                  className="hidden font-(family-name:--font-display) text-[22px] leading-none font-bold text-(--pomegranate) group-open:inline"
                >
                  −
                </span>
              </summary>
              <p className="max-w-[68ch] pb-4 text-(--ink-soft)">
                {translate(`items.${question}.answer`)}
              </p>
            </details>
          ))}
        </div>
      </PageWidth>
    </section>
  );
}
