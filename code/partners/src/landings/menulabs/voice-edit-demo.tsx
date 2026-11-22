'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AiBar, AiChip, ResultDish } from './ai-phone-parts';
import { useScenario, type ScenarioStep } from './use-scenario';

/** The length of this demo, as the AI section's rotation shows it. */
export const voiceEditDemoLength = 19000;

const steps = [
  { name: 'recording', at: 0 },
  { name: 'asked', at: 2600 },
  { name: 'card', at: 3600 },
  { name: 'question', at: 5600 },
  { name: 'answering', at: 8000 },
  { name: 'answered', at: 9300 },
  // A pause after "yes": the approval is read before the menu changes (developer).
  { name: 'menu', at: 11300 },
] as const satisfies readonly ScenarioStep<string>[];

type Step = (typeof steps)[number]['name'];

/** How a line of the conversation comes in: whole, never letter by letter (developer). */
const comeIn = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: 'easeOut' },
} as const;

/**
 * "The menu listens to your voice" (SPEC-0002, FR34; the mock-up): the owner sends a
 * voice message asking for a new dish, the AI shows it and asks about gluten, the owner
 * answers "yes" by voice, and the dish arrives in the menu with its labels — in the
 * page's language. The owner's messages look like a messenger's voice messages, with
 * what was said written under them.
 */
export function VoiceEditDemo() {
  const translate = useTranslations('landing.ai.voice');
  const translateDishes = useTranslations('landing.ai.dishes');
  const { reached, ref } = useScenario<Step>(steps, voiceEditDemoLength);
  const listening =
    (!reached('asked') || reached('answering')) && !reached('answered');

  return (
    <div ref={ref} className="flex h-full flex-col gap-[9px]">
      {reached('menu') ? (
        <VoiceMenu />
      ) : (
        <>
          <AiBar title={translate('title')}>
            <AiChip live>{translate('listening')}</AiChip>
          </AiBar>
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden">
            {reached('asked') && (
              <VoiceMessage
                label={translate('voiceMessage')}
                duration="0:08"
                transcript={translate('ownerAsks')}
                who={translate('you')}
              />
            )}
            {reached('card') && (
              <motion.div {...comeIn} className={aiLine}>
                <Who ai>{translate('ai')}</Who>
                <div className="grid gap-1 rounded-xl border border-(--line) bg-(--paper) px-2.5 py-[9px]">
                  <div className="flex justify-between gap-2 text-sm">
                    <b>{translateDishes('lulaKebab.name')}</b>
                    <em className="font-extrabold not-italic">2 800 ֏</em>
                  </div>
                  <small className="text-[11.5px] text-(--ink-soft)">
                    {translate('categoryLine')}
                  </small>
                  <div className="flex flex-wrap gap-1">
                    {(translate.raw('ingredients') as string[]).map(
                      (ingredient) => (
                        <span
                          key={ingredient}
                          className="rounded-full bg-(--apricot-soft) px-[7px] py-[5px] text-[11px] leading-none font-semibold text-(--ingredient)"
                        >
                          {ingredient}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              </motion.div>
            )}
            {reached('question') && (
              <motion.div {...comeIn} className={aiLine}>
                <Who ai>{translate('ai')}</Who>
                <span>
                  {translate.rich('question', {
                    b: (chunks: ReactNode) => <b>{chunks}</b>,
                  })}
                </span>
                <div className="flex gap-1.5">
                  <span className="rounded-full border border-(--mint) bg-(--mint) px-2.5 py-[7px] text-xs leading-none font-bold text-(--paper)">
                    {translate('yes')}
                  </span>
                  <span className="rounded-full border border-(--line) bg-(--paper) px-2.5 py-[7px] text-xs leading-none font-bold">
                    {translate('no')}
                  </span>
                </div>
              </motion.div>
            )}
            {reached('answered') && (
              <VoiceMessage
                label={translate('voiceMessage')}
                duration="0:02"
                transcript={translate('ownerAnswers')}
                who={translate('you')}
                short
              />
            )}
          </div>
          <div
            aria-hidden="true"
            data-listening={listening}
            className="flex flex-none items-center justify-center gap-3 pt-2 pb-0.5"
          >
            <span className="relative grid size-12 flex-none place-items-center rounded-full bg-(--pomegranate)">
              {listening &&
                [0, 0.8].map((delay) => (
                  <span
                    key={delay}
                    className="absolute inset-0 animate-[menulabs-halo_1.6s_ease-out_infinite] rounded-full bg-(--pomegranate) opacity-0"
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              <MicrophoneIcon className="relative z-[1] size-[22px] stroke-(--paper)" />
            </span>
            <span className="flex h-9 items-center gap-[3px]">
              {[0, 0.15, 0.3, 0.15, 0.45, 0.3, 0.15, 0.3, 0.45].map(
                (delay, bar) => (
                  <i
                    key={bar}
                    className={`h-1.5 w-1 rounded-[2px] bg-(--pomegranate) opacity-85 ${
                      listening
                        ? 'animate-[menulabs-level_0.9s_ease-in-out_infinite]'
                        : ''
                    }`}
                    style={{ animationDelay: `${delay}s` }}
                  />
                ),
              )}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function MicrophoneIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`fill-none stroke-[1.9] ${className ?? ''}`}
      strokeLinecap="round"
    >
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  );
}

/** The heights of a voice message's wave, as a messenger draws one. */
const waveHeights = [
  6, 10, 16, 9, 20, 14, 8, 18, 22, 12, 7, 15, 19, 10, 6, 13, 17, 9, 14, 8, 11,
  16, 7, 5,
];

/**
 * The owner's voice message, as a messenger shows one: a play button, the wave filling as
 * it plays, its length — and what was said, written under it.
 */
function VoiceMessage({
  label,
  duration,
  transcript,
  who,
  short = false,
}: {
  label: string;
  duration: string;
  transcript: string;
  who: string;
  short?: boolean;
}) {
  const bars = short ? waveHeights.slice(0, 10) : waveHeights;
  return (
    <motion.div
      {...comeIn}
      role="group"
      aria-label={`${who}: ${label}, ${duration}`}
      className={`${ownerLine} ${short ? 'min-w-[150px]' : 'w-[90%]'}`}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="grid size-8 flex-none place-items-center rounded-full bg-(--paper) text-(--ink)"
        >
          <svg viewBox="0 0 24 24" className="ml-0.5 size-3.5 fill-current">
            <path d="M7 4.5v15l12-7.5Z" />
          </svg>
        </span>
        <span
          aria-hidden="true"
          className="relative flex h-6 flex-1 items-center gap-[2px]"
        >
          {bars.map((height, bar) => (
            <i
              key={bar}
              className="w-[3px] flex-none rounded-full bg-(--on-night-soft)"
              style={{ height }}
            />
          ))}
          {/* The part already played, filling the wave from the left. */}
          <motion.span
            className="absolute inset-y-0 left-0 flex items-center gap-[2px] overflow-hidden"
            initial={{ width: 0 }}
            animate={{ width: '100%' }}
            transition={{
              duration: short ? 0.8 : 1.6,
              ease: 'linear',
              delay: 0.3,
            }}
          >
            {bars.map((height, bar) => (
              <i
                key={bar}
                className="w-[3px] flex-none rounded-full bg-(--scan-green)"
                style={{ height }}
              />
            ))}
          </motion.span>
        </span>
        <span className="flex-none text-[11px] font-semibold opacity-75">
          {duration}
        </span>
      </div>
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.9 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="text-[12.5px] leading-snug"
      >
        {transcript}
      </motion.span>
    </motion.div>
  );
}

const ownerLine =
  'grid max-w-[90%] gap-1.5 self-end rounded-[16px_16px_4px_16px] bg-(--ink) px-[11px] py-[9px] text-[13px] leading-[1.45] text-(--paper)';
const aiLine =
  'grid max-w-[90%] gap-1.5 self-start rounded-[16px_16px_16px_4px] bg-(--paper-tint) px-[11px] py-[9px] text-[13px] leading-[1.45]';

/** Who said a line: the owner, or the AI in pomegranate. */
function Who({ children, ai = false }: { children: ReactNode; ai?: boolean }) {
  return (
    <span
      className={`text-[10.5px] leading-none font-bold tracking-[0.06em] uppercase ${
        ai ? 'text-(--pomegranate)' : 'opacity-75'
      }`}
    >
      {children}
    </span>
  );
}

/** The menu once the owner said yes: the new dish arrives, its labels after it. */
function VoiceMenu() {
  const translate = useTranslations('landing.ai');
  return (
    <>
      <motion.div {...comeIn}>
        <AiBar title={translate('voice.menuTitle')}>
          <AiChip>{translate('voice.added')}</AiChip>
        </AiBar>
      </motion.div>
      <motion.h4
        {...comeIn}
        className="mt-1 flex items-baseline justify-between font-(family-name:--font-display) text-[13px] leading-tight font-bold"
      >
        <span>{translate('scan.hot')}</span>
        <small className="font-(family-name:--font-body) text-[11.5px] leading-none font-semibold text-(--ink-soft)">
          {translate('scan.dishCount', { count: 3 })}
        </small>
      </motion.h4>
      <motion.div {...comeIn}>
        <ResultDish dish="khorovats" />
      </motion.div>
      <motion.div {...comeIn}>
        <ResultDish dish="tolma" />
      </motion.div>
      <motion.div
        data-testid="new-dish"
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.9 }}
      >
        <ResultDish dish="lulaKebab" highlighted>
          <span className="col-span-full mt-1 flex flex-wrap gap-1">
            {(['glutenLabel', 'newLabel'] as const).map((label, index) => (
              <motion.span
                key={label}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 18,
                  delay: 2.2 + index * 0.4,
                }}
                className={`rounded-full px-[7px] py-[5px] text-[10.5px] leading-none font-bold ${
                  label === 'glutenLabel'
                    ? 'bg-(--apricot-soft) text-(--ingredient)'
                    : 'bg-(--pomegranate) text-(--on-pomegranate)'
                }`}
              >
                {translate(`voice.${label}`)}
              </motion.span>
            ))}
          </span>
        </ResultDish>
      </motion.div>
      <p className="m-0 mt-auto text-center text-xs text-(--ink-soft)">
        {translate('voice.note')}
      </p>
    </>
  );
}
