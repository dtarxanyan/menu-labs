import { useTranslations } from 'next-intl';
import { PageWidth } from './page-width';
import { Eyebrow, SectionTitle } from './section-parts';

const steps = ['signUp', 'upload', 'codes'] as const;

/** "How to start" (SPEC-0002, FR34; the mock-up): three numbered cards. */
export function StartStepsSection() {
  const translate = useTranslations('landing.start');
  return (
    <section
      aria-labelledby="start-title"
      className="bg-(--paper) py-(--section-space)"
    >
      <PageWidth>
        <div className="mb-(--head-space) grid justify-items-center gap-3.5 text-center">
          <Eyebrow>{translate('eyebrow')}</Eyebrow>
          <SectionTitle id="start-title">{translate('title')}</SectionTitle>
        </div>
        <ol className="m-0 grid list-none gap-5 p-0 min-[761px]:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step}
              className="grid content-start gap-3 rounded-3xl bg-(--paper-tint) p-8 max-[640px]:p-6"
            >
              <span
                aria-hidden="true"
                className="font-(family-name:--font-display) text-[40px] leading-none font-extrabold text-(--pomegranate)"
              >
                {index + 1}
              </span>
              <h3 className="text-[19px] leading-[1.3] font-bold">
                {translate(`steps.${step}.title`)}
              </h3>
              <p className="text-(--ink-soft)">
                {translate(`steps.${step}.text`)}
              </p>
            </li>
          ))}
        </ol>
      </PageWidth>
    </section>
  );
}
