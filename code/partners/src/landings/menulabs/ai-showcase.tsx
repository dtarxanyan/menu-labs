'use client';

import { Camera, Mic } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { AiWaiterDemo, aiWaiterDemoLength } from './ai-waiter-demo';
import { MenuScanDemo, menuScanDemoLength } from './menu-scan-demo';
import { WaiterIcon } from './waiter-icon';
import { useScenario } from './use-scenario';
import { VoiceEditDemo, voiceEditDemoLength } from './voice-edit-demo';

const demos = ['upload', 'voice', 'waiter'] as const;

type Demo = (typeof demos)[number];

const demoLengths: Record<Demo, number> = {
  upload: menuScanDemoLength,
  voice: voiceEditDemoLength,
  waiter: aiWaiterDemoLength,
};

/** The three demos one after another, each for its own length, until one is picked. */
const rotation = [
  { name: 'upload', at: 0 },
  { name: 'voice', at: demoLengths.upload },
  { name: 'waiter', at: demoLengths.upload + demoLengths.voice },
] as const;

const rotationLength =
  demoLengths.upload + demoLengths.voice + demoLengths.waiter;

const demoComponents: Record<Demo, () => ReactNode> = {
  upload: MenuScanDemo,
  voice: VoiceEditDemo,
  waiter: AiWaiterDemo,
};

const demoIcons: Record<Demo, (props: { className?: string }) => ReactNode> = {
  upload: (props) => <Camera aria-hidden="true" strokeWidth={1.8} {...props} />,
  voice: (props) => <Mic aria-hidden="true" strokeWidth={1.8} {...props} />,
  waiter: WaiterIcon,
};

/**
 * The AI section's showcase (SPEC-0002, FR34; the mock-up): three tabs, each with its
 * description always in sight, and a phone playing the chosen one's demo. The demos go
 * round by themselves, a bar filling under the one shown, until the visitor picks one.
 * On a phone the phone is left out — a phone inside a phone — and the tabs read as a list.
 */
export function AiShowcase({ head }: { head: ReactNode }) {
  const translate = useTranslations('landing.ai');
  const [picked, setPicked] = useState<{ demo: Demo; times: number } | null>(
    null,
  );
  const rotating = picked === null;
  const { step, round, ref, still } = useScenario<Demo>(
    rotation,
    rotationLength,
    {
      paused: !rotating,
    },
  );
  const shown = picked?.demo ?? step;
  const ShownDemo = demoComponents[shown];

  function pick(demo: Demo) {
    // Picked again, the same demo plays from its start.
    setPicked((current) => ({ demo, times: (current?.times ?? 0) + 1 }));
  }

  function moveWithArrows(event: KeyboardEvent, index: number) {
    const by =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? -1
          : 0;
    if (!by) {
      return;
    }
    event.preventDefault();
    const next = demos[(index + by + demos.length) % demos.length];
    pick(next);
    document.getElementById(`ai-tab-${next}`)?.focus();
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-w-0 gap-4">
        {head}
        <div
          role="tablist"
          aria-label={translate('tabsLabel')}
          aria-orientation="vertical"
          className="mt-3 grid gap-2.5"
        >
          {demos.map((demo, index) => {
            const selected = demo === shown;
            const Icon = demoIcons[demo];
            return (
              <button
                key={demo}
                type="button"
                role="tab"
                id={`ai-tab-${demo}`}
                aria-selected={selected}
                aria-controls="ai-demo"
                tabIndex={selected ? 0 : -1}
                onClick={() => pick(demo)}
                onKeyDown={(event) => moveWithArrows(event, index)}
                className={`relative flex w-full items-start gap-3.5 overflow-hidden rounded-[18px] border px-[18px] py-4 text-left transition-colors duration-200 hover:bg-(--night-raised) max-sm:cursor-default max-sm:border-(--night-line) max-sm:bg-(--night-raised) ${
                  selected
                    ? 'border-(--pomegranate) bg-(--night-raised)'
                    : 'border-(--night-line)'
                }`}
              >
                <span
                  className={`grid size-[42px] flex-none place-items-center rounded-[13px] max-sm:bg-(--pomegranate) max-sm:text-(--on-pomegranate) ${
                    selected
                      ? 'bg-(--pomegranate) text-(--on-pomegranate)'
                      : 'bg-(--night-raised) text-(--on-night)'
                  }`}
                >
                  <Icon className="size-[21px]" />
                </span>
                <span className="grid min-w-0 gap-1.5">
                  <b
                    className={`font-(family-name:--font-display) text-lg leading-tight font-bold max-sm:text-(--on-night) ${
                      selected ? '' : 'text-(--on-night-soft)'
                    }`}
                  >
                    {translate(`demos.${demo}.title`)}
                  </b>
                  <small className="text-[15px] leading-normal text-(--on-night-soft)">
                    {translate(`demos.${demo}.text`)}
                  </small>
                  <span
                    className={`mt-1 text-[13px] leading-none font-bold max-sm:hidden ${
                      selected ? 'text-(--scan-green)' : 'text-(--apricot)'
                    }`}
                  >
                    {translate(selected ? 'cueNow' : 'cueWatch')}
                  </span>
                </span>
                {/* Nothing rotates for a visitor who asked for less movement. */}
                {selected && rotating && !still && (
                  <motion.span
                    key={`${round}-${demo}`}
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 h-[3px] bg-(--pomegranate) max-sm:hidden"
                    initial={{ width: '0%' }}
                    animate={{ width: '100%' }}
                    transition={{
                      duration: demoLengths[demo] / 1000,
                      ease: 'linear',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div
        ref={ref}
        className="relative grid min-w-0 place-items-center max-sm:hidden"
      >
        <div
          aria-hidden="true"
          className="absolute size-[420px] max-w-full rounded-full bg-[radial-gradient(circle,var(--ai-glow),transparent_65%)] blur-[10px]"
        />
        <div className="relative w-[300px] max-w-full rounded-[44px] bg-linear-145 from-(--phone-case-light) to-(--phone-case-dark) p-2.5 shadow-(--shadow-ai-phone)">
          <div
            id="ai-demo"
            role="tabpanel"
            aria-labelledby={`ai-tab-${shown}`}
            className="relative h-[560px] overflow-hidden rounded-[35px] bg-(--paper) px-3.5 py-4 text-(--ink)"
          >
            <ShownDemo key={`${shown}-${round}-${picked?.times ?? 0}`} />
          </div>
        </div>
        <div className="relative mt-[18px] flex items-center justify-center gap-3.5">
          <div
            role="group"
            aria-label={translate('dotsLabel')}
            className="flex gap-2"
          >
            {demos.map((demo, index) => (
              <button
                key={demo}
                type="button"
                aria-current={demo === shown}
                aria-label={translate('dot', {
                  number: index + 1,
                  name: translate(`demos.${demo}.short`),
                })}
                onClick={() => pick(demo)}
                className={`h-2.5 rounded-full transition-[width,background] duration-300 ${
                  demo === shown
                    ? 'w-[26px] bg-(--pomegranate)'
                    : 'w-2.5 bg-(--night-line)'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              pick(demos[(demos.indexOf(shown) + 1) % demos.length])
            }
            className="h-10 rounded-full border border-(--night-line) bg-(--night-raised) px-4 text-sm leading-none font-bold text-(--on-night) hover:border-(--pomegranate)"
          >
            {translate('next')}
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
