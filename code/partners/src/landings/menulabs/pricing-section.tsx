import {
  Bell,
  Monitor,
  Percent,
  QrCode,
  Receipt,
  Sparkles,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { JoinButton } from './join-state';
import { PageWidth } from './page-width';
import { Eyebrow, Lede, SectionTitle } from './section-parts';

/** What is free, with its icon, in the mock-up's order. */
const freeFeatures: { key: string; Icon: LucideIcon }[] = [
  { key: 'menu', Icon: QrCode },
  { key: 'orders', Icon: Receipt },
  { key: 'kitchen', Icon: Monitor },
  { key: 'notifications', Icon: Bell },
  { key: 'marketing', Icon: Sparkles },
  { key: 'guestBase', Icon: UserPlus },
  { key: 'roles', Icon: Users },
  { key: 'commission', Icon: Percent },
];

const aiFlow = ['setLimit', 'works', 'neverOver'] as const;

function bold(chunks: ReactNode) {
  return <b className="text-(--on-night)">{chunks}</b>;
}

/**
 * The prices (SPEC-0002, FR34; the developer's model of 2026-11-23, not the mock-up's):
 * the platform free for 3 months, then 9 999 ֏ a month; AI paid apart, from day one, up
 * to a limit the restaurant sets from 999 ֏ and only as used.
 */
export function PricingSection() {
  const translate = useTranslations('landing.prices');
  return (
    <section
      id="prices"
      aria-labelledby="prices-title"
      className="bg-(--paper-tint) py-(--section-space)"
    >
      <PageWidth>
        <div className="mx-auto mb-(--head-space) grid max-w-[60ch] justify-items-center gap-3.5 text-center">
          <Eyebrow>{translate('eyebrow')}</Eyebrow>
          <SectionTitle id="prices-title">{translate('title')}</SectionTitle>
          <Lede>{translate('lede')}</Lede>
        </div>
        <div className="mx-auto grid max-w-[1040px] items-stretch gap-5 min-[861px]:grid-cols-2">
          <article className="grid content-start gap-3.5 rounded-3xl border border-(--line) bg-(--paper) p-8 shadow-(--shadow-soft) max-[640px]:p-6">
            <span className="justify-self-start rounded-full bg-(--mint-soft) px-[11px] py-[7px] text-xs leading-none font-bold tracking-[0.08em] text-(--mint) uppercase">
              {translate('free.label')}
            </span>
            <h3 className="text-[22px] leading-tight font-bold">
              {translate('free.title')}
            </h3>
            <p className="m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <b className="font-(family-name:--font-display) text-[56px] leading-none font-extrabold text-(--mint)">
                {translate('free.price')}
              </b>
              {/* After the free months (developer, 2026-11-23). */}
              <span className="text-lg font-bold text-(--ink-soft)">
                {translate('free.after')}
              </span>
            </p>
            <p className="text-(--ink-soft)">{translate('free.note')}</p>
            <ul className="m-0 mt-1.5 mb-2.5 grid list-none grid-cols-2 gap-x-4 gap-y-3 p-0 max-[420px]:grid-cols-1">
              {freeFeatures.map(({ key, Icon }) => (
                <li
                  key={key}
                  className="flex items-center gap-2.5 text-[14.5px] font-semibold"
                >
                  <span className="grid size-[34px] flex-none place-items-center rounded-[10px] bg-(--paper-tint)">
                    <Icon
                      aria-hidden="true"
                      strokeWidth={1.8}
                      className="size-[18px]"
                    />
                  </span>
                  {translate(`free.features.${key}`)}
                </li>
              ))}
            </ul>
            <JoinButton
              tab="signUp"
              variant="secondary"
              className="mt-auto h-[52px] w-full rounded-full text-base font-bold"
            >
              {translate('startFree')}
            </JoinButton>
          </article>

          <article className="menulabs-dark grid content-start gap-3.5 rounded-3xl bg-[radial-gradient(120%_80%_at_100%_0%,var(--night-glow)_0%,var(--night)_55%)] p-8 shadow-(--shadow-dark-card) max-[640px]:p-6">
            <span className="justify-self-start rounded-full bg-(--pomegranate) px-[11px] py-[7px] text-xs leading-none font-bold tracking-[0.08em] text-(--on-pomegranate) uppercase">
              {translate('ai.label')}
            </span>
            <h3 className="text-[22px] leading-tight font-bold">
              {translate('ai.title')}
            </h3>
            <p className="m-0 flex items-baseline gap-2">
              <span className="font-semibold text-(--on-night-soft)">
                {translate('ai.from')}
              </span>
              <b className="font-(family-name:--font-display) text-[56px] leading-none font-extrabold">
                {translate('ai.price')}
              </b>
            </p>
            <p className="text-(--on-night-soft)">{translate('ai.note')}</p>
            <ol className="m-0 mt-1 mb-2 grid list-none gap-2.5 p-0">
              {aiFlow.map((step, index) => (
                <li
                  key={step}
                  className="relative pl-9 text-[14.5px] text-(--on-night-soft)"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 left-0 grid size-[26px] place-items-center rounded-full bg-(--pomegranate) text-xs leading-none font-extrabold text-(--on-pomegranate)"
                  >
                    {index + 1}
                  </span>
                  {translate.rich(`ai.flow.${step}`, { b: bold })}
                </li>
              ))}
            </ol>
            <JoinButton
              tab="signUp"
              className="mt-auto h-[52px] w-full rounded-full text-base font-bold shadow-(--shadow-cta)"
            >
              {/* Not "Start free": AI is paid from day one (developer, 2026-11-23). */}
              {translate('ai.cta')}
            </JoinButton>
          </article>
        </div>
      </PageWidth>
    </section>
  );
}
