'use client';

import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { useScenario, type ScenarioStep } from './use-scenario';

const steps = [
  { name: 'idle', at: 0 },
  { name: 'called', at: 1000 },
  { name: 'sayingReady', at: 4200 },
  { name: 'ready', at: 5900 },
  { name: 'sayingOut', at: 8400 },
  { name: 'out', at: 9800 },
  { name: 'bill', at: 12600 },
] as const satisfies readonly ScenarioStep<string>[];

type Step = (typeof steps)[number]['name'];

/** One round of the kitchen's day, from a quiet screen to the bill: 17 seconds. */
export const kitchenSceneLength = 17000;

/** The waiter's notices, oldest first, and the step each arrives at. */
const notices = [
  { key: 'order', icon: '🧾', tone: 'order', arrivesAt: 'idle' },
  { key: 'call', icon: '🛎', tone: 'call', arrivesAt: 'called' },
  { key: 'ready', icon: '✓', tone: 'ready', arrivesAt: 'ready' },
  { key: 'out', icon: '⛔', tone: 'out', arrivesAt: 'out' },
  { key: 'bill', icon: '🧾', tone: 'call', arrivesAt: 'bill' },
] as const;

/** How many notices the waiter's phone shows: the newest. */
const noticesShown = 4;

const noticeTones = {
  order: 'bg-(--ink) text-(--paper)',
  call: 'bg-(--apricot)',
  ready: 'bg-(--mint) text-(--paper)',
  out: 'bg-(--pomegranate-soft)',
} as const;

/** How long each order on the screen has waited when the round begins, in seconds. */
const waitedAtStart = {
  table2: 845,
  table4: 192,
  table5: 100,
  table1Cold: 330,
};

/** "mm:ss", as a kitchen screen shows how long an order has waited. */
function waited(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The springs a card arrives with: a little overshoot, as a notification lands. */
const arrive = { type: 'spring', stiffness: 380, damping: 24 } as const;

/**
 * The staff section's scene (SPEC-0002, FR34; the mock-up): a kitchen screen with its
 * stations, timers ticking and a stop list, the cook speaking to it — "khorovats for
 * table 4 is ready", "we're out of tan" — and a waiter's phone where each of these
 * arrives as a notice, newest on top.
 */
export function KitchenScene() {
  const translate = useTranslations('landing.staff');
  const { reached, step, ref, still } = useScenario<Step>(
    steps,
    kitchenSceneLength,
  );
  const [secondsPassed, setSecondsPassed] = useState(0);

  useEffect(() => {
    if (still) {
      return;
    }
    const ticking = setInterval(
      () => setSecondsPassed((seconds) => seconds + 1),
      1000,
    );
    return () => clearInterval(ticking);
  }, [still]);

  // The timers start again with each round, as the orders do.
  const age = (key: keyof typeof waitedAtStart) =>
    waited(waitedAtStart[key] + (secondsPassed % (kitchenSceneLength / 1000)));
  const listening = step === 'sayingReady' || step === 'sayingOut';
  const said =
    step === 'sayingReady'
      ? translate('screen.saidReady')
      : step === 'sayingOut'
        ? translate('screen.saidOut')
        : translate('screen.prompt');
  const table4Ready = reached('ready');
  const shownNotices = notices
    .filter((notice) => reached(notice.arrivesAt))
    .reverse()
    .slice(0, noticesShown);

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={ref}
        className="grid items-stretch gap-6 min-[980px]:grid-cols-[minmax(0,1fr)_290px]"
      >
        {/* Both have a fixed height: a notice or a stop-list line arriving moves things
            inside them, never the page around them. */}
        <div className="min-w-0 rounded-[26px] bg-linear-145 from-(--phone-case-light) to-(--phone-case-dark) p-2 shadow-(--shadow-ai-phone) min-[980px]:h-[480px]">
          <div
            role="img"
            aria-label={translate('screenLabel')}
            className="flex h-full flex-col overflow-hidden rounded-[20px] bg-(--screen-dark) p-3.5 text-(--on-night)"
          >
            <div className="flex items-center gap-2.5 px-1.5 pt-1 pb-3 text-[13px] font-bold text-(--on-night-soft)">
              <span>{translate('screen.title')}</span>
              <span className="ml-auto rounded-full bg-(--night-raised) px-[9px] py-1.5 text-[11px] leading-none text-(--on-night) max-[680px]:hidden">
                {translate('screen.role')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-(--scan-green) max-[680px]:ml-auto">
                <i className="size-2 animate-[menulabs-blink_1.6s_infinite] rounded-full bg-(--scan-green)" />
                {translate('screen.live')}
              </span>
            </div>
            <div className="grid min-h-0 flex-1 gap-3 overflow-hidden min-[681px]:grid-cols-[1fr_150px]">
              <div className="grid min-w-0 grid-cols-2 gap-2.5 min-[681px]:grid-cols-3">
                <Station title={translate('screen.grill')}>
                  <Order
                    table={translate('screen.table', { number: 2 })}
                    items={[translate('screen.items.khorovats3')]}
                    waited={age('table2')}
                    late
                  />
                  <Order
                    table={translate('screen.table', { number: 4 })}
                    items={[
                      translate('screen.items.khorovats2'),
                      translate('screen.items.lulaKebab'),
                    ]}
                    waited={age('table4')}
                    ready={table4Ready ? translate('screen.ready') : undefined}
                    flash={step === 'ready'}
                  />
                </Station>
                <Station title={translate('screen.bar')}>
                  <Order
                    table={translate('screen.table', { number: 5 })}
                    items={[translate('screen.items.pomegranateJuice')]}
                    waited={age('table5')}
                  />
                  <Order
                    table={translate('screen.table', { number: 1 })}
                    items={[translate('screen.items.coffee')]}
                    ready={translate('screen.ready')}
                  />
                </Station>
                <Station title={translate('screen.cold')} hideOnSmall>
                  <Order
                    table={translate('screen.table', { number: 1 })}
                    items={[translate('screen.items.tolma')]}
                    waited={age('table1Cold')}
                  />
                </Station>
              </div>
              <aside className="grid content-start gap-2 overflow-hidden rounded-xl border border-(--night-line) bg-(--night-raised) p-2.5 max-[680px]:hidden">
                <h4 className="m-0 mb-0.5 text-[11px] leading-none font-bold tracking-[0.1em] text-(--on-night-soft) uppercase">
                  {translate('screen.stoplist')}
                </h4>
                <AnimatePresence initial={false}>
                  {reached('out') && (
                    <motion.div
                      key="tan"
                      layout
                      initial={{ opacity: 0, y: 16, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={arrive}
                    >
                      <StopItem
                        name={translate('screen.tan')}
                        note={translate('screen.tanOut')}
                      />
                    </motion.div>
                  )}
                  <motion.div key="gata" layout transition={arrive}>
                    <StopItem
                      name={translate('screen.gata')}
                      note={translate('screen.until')}
                      last
                    />
                  </motion.div>
                </AnimatePresence>
              </aside>
            </div>
            <div
              data-listening={listening}
              className="mt-3.5 flex h-[62px] flex-none items-center gap-3 rounded-2xl border border-(--night-line) bg-(--night-raised) px-3.5"
            >
              <span
                aria-hidden="true"
                className="relative grid size-10 flex-none place-items-center rounded-full bg-(--pomegranate)"
              >
                {listening &&
                  [0, 0.8].map((delay) => (
                    <span
                      key={delay}
                      className="absolute inset-0 animate-[menulabs-halo_1.6s_ease-out_infinite] rounded-full bg-(--pomegranate) opacity-0"
                      style={{ animationDelay: `${delay}s` }}
                    />
                  ))}
                <svg
                  viewBox="0 0 24 24"
                  className="relative z-[1] size-[19px] fill-none stroke-(--paper) stroke-[1.9]"
                  strokeLinecap="round"
                >
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
                </svg>
              </span>
              <span
                aria-hidden="true"
                className="flex h-7 items-center gap-[3px]"
              >
                {[0, 0.15, 0.3, 0.15, 0.45, 0.3, 0.15].map((delay, bar) => (
                  <i
                    key={bar}
                    className={`h-1.5 w-1 rounded-[2px] bg-(--apricot) ${
                      listening
                        ? 'animate-[menulabs-level_0.9s_ease-in-out_infinite]'
                        : ''
                    }`}
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              </span>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={said}
                  data-testid="cook-said"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.3 }}
                  className={`min-w-0 truncate text-[15px] font-bold max-[680px]:text-[13.5px] ${
                    listening ? 'text-(--on-night)' : 'text-(--on-night-soft)'
                  }`}
                >
                  {said}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="h-[480px] w-full rounded-[38px] bg-linear-145 from-(--phone-case-light) to-(--phone-case-dark) p-[9px] shadow-(--shadow-ai-phone) max-[979px]:mx-auto max-[979px]:h-[420px] max-[979px]:max-w-[320px]">
          <div
            role="img"
            aria-label={translate('phoneLabel')}
            className="flex h-full flex-col gap-3 overflow-hidden rounded-[30px] bg-(--paper) px-3 py-4 text-(--ink)"
          >
            <div className="flex items-center gap-2.5 border-b border-(--line) pb-2.5">
              <span className="grid size-9 place-items-center rounded-full bg-(--apricot) font-extrabold">
                {translate('waiter.initial')}
              </span>
              <div>
                <b className="block text-[15px]">{translate('waiter.name')}</b>
                <small className="text-xs text-(--ink-soft)">
                  {translate('waiter.role')}
                </small>
              </div>
            </div>
            <div
              data-testid="waiter-notices"
              className="grid content-start gap-2"
            >
              <AnimatePresence initial={false} mode="popLayout">
                {shownNotices.map((notice, index) => (
                  <motion.div
                    key={notice.key}
                    layout
                    initial={{ opacity: 0, y: -18, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={arrive}
                    className={`flex items-center gap-2.5 rounded-[14px] border bg-(--paper-tint) px-[11px] py-2.5 ${
                      index === 0 && notice.key !== 'order'
                        ? 'border-(--pomegranate)'
                        : 'border-(--line)'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-[34px] flex-none place-items-center rounded-[10px] text-base ${noticeTones[notice.tone]}`}
                    >
                      {notice.icon}
                    </span>
                    <div>
                      <b className="block text-[13.5px] leading-[1.3]">
                        {translate(`notes.${notice.key}.title`)}
                      </b>
                      <small className="text-xs text-(--ink-soft)">
                        {translate(`notes.${notice.key}.detail`)}
                      </small>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

/** One station's column on the kitchen screen. */
function Station({
  title,
  hideOnSmall = false,
  children,
}: {
  title: string;
  hideOnSmall?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`grid min-w-0 content-start gap-2 ${hideOnSmall ? 'max-[680px]:hidden' : ''}`}
    >
      <h4 className="m-0 mb-0.5 text-[11px] leading-none font-bold tracking-[0.1em] text-(--on-night-soft) uppercase">
        {title}
      </h4>
      {children}
    </div>
  );
}

/** An order on the screen: its table, how long it has waited (or "Ready"), its dishes. */
function Order({
  table,
  items,
  waited: waitedFor,
  ready,
  late = false,
  flash = false,
}: {
  table: string;
  items: string[];
  waited?: string;
  ready?: string;
  late?: boolean;
  flash?: boolean;
}) {
  return (
    <div
      className={`grid gap-[5px] rounded-xl border bg-(--night-raised) p-3 text-sm transition-[opacity,border-color,box-shadow] duration-500 ${
        flash
          ? 'border-(--scan-green) shadow-[0_0_0_3px_var(--scan-green-soft)]'
          : late
            ? 'border-(--late)'
            : 'border-(--night-line)'
      } ${ready && !flash ? 'opacity-60' : ''}`}
    >
      <div className="flex justify-between gap-1.5">
        <b>{table}</b>
        {ready ? (
          <span className="text-[11px] leading-none font-bold text-(--scan-green)">
            {ready}
          </span>
        ) : (
          <span
            className={`font-mono text-xs leading-none font-bold ${late ? 'text-(--late)' : 'text-(--apricot)'}`}
          >
            {waitedFor}
          </span>
        )}
      </div>
      <ul className="m-0 list-disc pl-4 text-(--on-night-soft) marker:text-(--night-line)">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** A dish on the stop list, struck through, with why or until when. */
function StopItem({
  name,
  note,
  last = false,
}: {
  name: string;
  note: string;
  last?: boolean;
}) {
  return (
    <div
      className={`grid gap-0.5 text-[13px] font-bold ${last ? '' : 'border-b border-(--night-line) pb-1.5'}`}
    >
      <span className="line-through decoration-(--late)">{name}</span>
      <small className="text-[11.5px] font-semibold text-(--on-night-soft)">
        {note}
      </small>
    </div>
  );
}
