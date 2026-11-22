import { Gift, Link2, Send, UserPlus, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PageWidth } from './page-width';
import { Eyebrow, Lede, SectionTitle } from './section-parts';
import { WaiterIcon } from './waiter-icon';

/** The four quiet tools beside the featured one, in the mock-up's order. */
const tools: { key: string; Icon: LucideIcon }[] = [
  { key: 'referral', Icon: Link2 },
  { key: 'bonuses', Icon: Gift },
  { key: 'guestBase', Icon: UserPlus },
  { key: 'inTouch', Icon: Send },
];

/**
 * "Marketing that runs itself" (SPEC-0002, FR34; the mock-up): one dark featured card —
 * the AI waiter that sells better, with its chat — and four calm cards beside it.
 */
export function MarketingSection() {
  const translate = useTranslations('landing.marketing');
  return (
    <section
      id="marketing"
      aria-labelledby="marketing-title"
      className="bg-(--paper-tint) py-(--section-space)"
    >
      <PageWidth>
        <div className="mx-auto mb-(--head-space) grid max-w-[60ch] justify-items-center gap-3.5 text-center">
          <Eyebrow>{translate('eyebrow')}</Eyebrow>
          <SectionTitle id="marketing-title">{translate('title')}</SectionTitle>
          <Lede>{translate('lede')}</Lede>
        </div>
        <div className="grid gap-4 min-[980px]:grid-cols-[1.15fr_1fr_1fr] min-[980px]:grid-rows-[auto_auto] min-[621px]:grid-cols-2">
          <article className="menulabs-dark grid content-between gap-6 rounded-[28px] bg-[radial-gradient(120%_90%_at_100%_0%,var(--night-glow)_0%,var(--night)_60%)] p-9 max-[620px]:p-6 min-[621px]:col-span-2 min-[980px]:col-span-1 min-[980px]:row-span-2">
            <div className="grid gap-3">
              <span className="grid size-[46px] place-items-center rounded-[14px] bg-(--pomegranate) text-(--on-pomegranate)">
                <WaiterIcon className="size-[22px]" />
              </span>
              <h3 className="text-[clamp(22px,2.4vw,28px)] leading-[1.2] font-bold">
                {translate('featured.title')}
              </h3>
              <p className="text-base text-(--on-night-soft)">
                {translate('featured.text')}
              </p>
              <span className="mt-1 text-[13px] leading-none font-extrabold text-(--apricot)">
                {translate('featured.outcome')}
              </span>
            </div>
            <div aria-hidden="true" className="grid gap-2.5">
              <p className="m-0 max-w-[85%] justify-self-end rounded-[18px_18px_4px_18px] bg-(--pomegranate) px-[15px] py-3 text-[15px] leading-[1.45] text-(--on-pomegranate)">
                {translate('featured.guest')}
              </p>
              <p className="m-0 max-w-[85%] justify-self-start rounded-[18px_18px_18px_4px] border border-(--night-line) bg-(--night-raised) px-[15px] py-3 text-[15px] leading-[1.45]">
                {translate('featured.waiter')}
              </p>
              <span className="justify-self-start rounded-full bg-(--apricot) px-3.5 py-2.5 text-[13px] leading-none font-bold text-(--ink)">
                {translate('featured.pick')}
              </span>
            </div>
          </article>
          {tools.map(({ key, Icon }) => (
            <article
              key={key}
              className="grid content-start gap-2.5 rounded-3xl border border-(--line) bg-(--paper) p-7 transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-(--shadow-soft) max-[620px]:p-6"
            >
              <span className="grid size-[46px] place-items-center rounded-[14px] bg-(--apricot-soft) text-(--apricot-deep)">
                <Icon
                  aria-hidden="true"
                  strokeWidth={1.8}
                  className="size-[22px]"
                />
              </span>
              <h3 className="text-[19px] leading-[1.3] font-bold">
                {translate(`tools.${key}.title`)}
              </h3>
              <p className="text-[15px] text-(--ink-soft)">
                {translate(`tools.${key}.text`)}
              </p>
              <span className="mt-1 text-[13px] leading-none font-extrabold text-(--pomegranate)">
                {translate(`tools.${key}.outcome`)}
              </span>
            </article>
          ))}
        </div>
      </PageWidth>
    </section>
  );
}
