'use client';

import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import {
  cartSummary,
  categories,
  dishes,
  firstOrderNumber,
  languageName,
  languageSheetHeading,
  orderButton,
  restaurantName,
  sheetLanguages,
  tableName,
  typedSearches,
  type MenuText,
} from './menu-language-demo-content';
import { useScenario, type ScenarioStep } from './use-scenario';

const steps = [
  { name: 'armenian', at: 0 },
  { name: 'pillPressed', at: 3000 },
  { name: 'sheetOpen', at: 3300 },
  { name: 'typedF', at: 4400 },
  { name: 'typedFr', at: 4900 },
  { name: 'typedFra', at: 5400 },
  { name: 'picked', at: 6100 },
  { name: 'sheetClosed', at: 6900 },
  { name: 'french', at: 7400 },
  { name: 'ordered', at: 10500 },
] as const satisfies readonly ScenarioStep<string>[];

type Step = (typeof steps)[number]['name'];

/** One round, from the Armenian menu to the next order: 18 seconds, as the mock-up. */
const roundLength = 18000;

/** The springs every move of this demo uses: quick, settling without a bounce. */
const settle = { type: 'spring', stiffness: 320, damping: 32 } as const;

/**
 * The first screen's demo (SPEC-0002, FR34; the mock-up): a guest's menu in Armenian, the
 * language sheet searched for French, the same menu turning French row by row, the order,
 * and the kitchen's ticket in the page's language with the waiter's notice.
 */
export function MenuLanguageDemo() {
  const translate = useTranslations('landing.hero');
  const { reached, round, ref } = useScenario<Step>(steps, roundLength);

  const language: keyof MenuText = reached('french') ? 'fr' : 'hy';
  const sheetOpen = reached('sheetOpen') && !reached('sheetClosed');
  const typed = reached('typedFra')
    ? typedSearches[2]
    : reached('typedFr')
      ? typedSearches[1]
      : reached('typedF')
        ? typedSearches[0]
        : '';
  const shownLanguages = sheetLanguages.filter(
    (sheetLanguage) => typed === '' || sheetLanguage.searchedBy.includes(typed),
  );
  const ordered = reached('ordered');
  const orderNumber = firstOrderNumber + round - (ordered ? 0 : 1);

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={ref}
        role="img"
        aria-label={translate('stageLabel')}
        className="relative min-h-[580px] min-w-0 max-[899px]:mx-auto max-[899px]:w-full max-[899px]:max-w-[560px] max-[520px]:flex max-[520px]:min-h-0 max-[520px]:flex-col max-[520px]:items-center max-[520px]:gap-4"
      >
        <div
          aria-hidden="true"
          className="absolute inset-[8%_4%_10%_14%] rounded-[40px] bg-[radial-gradient(60%_60%_at_30%_30%,var(--apricot-soft),transparent_70%),radial-gradient(50%_50%_at_80%_70%,var(--pomegranate-soft),transparent_70%)]"
        />
        <div className="relative z-[2] w-[300px] max-w-full rounded-[42px] bg-(--ink) p-2.5 shadow-(--shadow-phone)">
          <div className="relative flex h-[560px] flex-col overflow-hidden rounded-[33px] bg-(--paper)">
            <div className="grid gap-1 border-b border-(--line) px-4 pt-3.5 pb-2.5">
              <small className="flex items-center justify-between text-xs font-semibold text-(--ink-soft)">
                <Swapped text={tableName} language={language} />
                <motion.span
                  animate={{
                    scale:
                      reached('pillPressed') && !reached('sheetClosed')
                        ? 0.94
                        : 1,
                  }}
                  transition={settle}
                  className={`rounded-full border border-(--line) px-[9px] py-1 text-[11.5px] font-bold transition-colors duration-300 ${
                    reached('pillPressed') && !reached('sheetClosed')
                      ? 'bg-(--ink) text-(--paper)'
                      : 'bg-(--paper) text-(--ink)'
                  }`}
                >
                  <span aria-hidden="true">🌐</span> {languageName[language]} ▾
                </motion.span>
              </small>
              <b className="font-(family-name:--font-display) text-[17px] leading-tight font-bold">
                {restaurantName}
              </b>
            </div>
            <div className="flex gap-1.5 px-3 pt-2.5 pb-0.5">
              {categories.map((category, index) => (
                <span
                  key={category.hy}
                  className={`rounded-full px-2.5 py-[7px] text-xs leading-none font-bold ${
                    index === 0
                      ? 'bg-(--pomegranate-soft) text-(--pomegranate)'
                      : 'text-(--ink-soft)'
                  }`}
                >
                  <Swapped text={category} language={language} />
                </span>
              ))}
            </div>
            <div className="grid min-h-0 flex-1 content-start gap-2 overflow-hidden px-3 py-2.5">
              {dishes.map((dish, row) => (
                <div
                  key={dish.name.hy}
                  className="flex items-center gap-2.5 rounded-[14px] border border-(--line) p-[7px]"
                >
                  <Image
                    src={dish.photo}
                    alt=""
                    width={52}
                    height={52}
                    className="size-[52px] flex-none rounded-xl object-cover"
                  />
                  <div className="grid min-w-0 flex-1">
                    <b className="text-sm">
                      <Swapped text={dish.name} language={language} row={row} />
                    </b>
                    <small className="truncate text-xs text-(--ink-soft)">
                      <Swapped
                        text={dish.description}
                        language={language}
                        row={row}
                      />
                    </small>
                  </div>
                  <em className="text-[13px] font-extrabold not-italic">
                    {dish.price}
                  </em>
                </div>
              ))}
            </div>
            <div className="mx-3 mb-3 flex items-center justify-between gap-2 rounded-2xl bg-(--ink) px-3 py-3 text-[13px] leading-tight font-bold text-(--paper)">
              <span className="whitespace-nowrap">
                <Swapped text={cartSummary} language={language} />
              </span>
              <span
                className={`rounded-[10px] px-3 py-[9px] whitespace-nowrap transition-colors duration-300 ${
                  ordered ? 'bg-(--mint)' : 'bg-(--pomegranate)'
                }`}
              >
                <Swapped text={orderButton} language={language} />
              </span>
            </div>

            <AnimatePresence>
              {sheetOpen && (
                <motion.div
                  key="shade"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4 }}
                  className="absolute inset-0 z-[4] bg-(--night)/35"
                />
              )}
              {sheetOpen && (
                <motion.div
                  key="sheet"
                  data-testid="language-sheet"
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={settle}
                  className="absolute inset-x-0 bottom-0 z-[5] grid gap-2.5 rounded-t-[22px] bg-(--paper) px-3.5 pt-4 pb-[18px] shadow-(--shadow-sheet)"
                >
                  <b className="font-(family-name:--font-display) text-sm leading-tight font-bold">
                    {languageSheetHeading}
                  </b>
                  <div className="flex h-10 items-center gap-2 rounded-xl border-2 border-(--pomegranate) px-3 text-sm font-bold">
                    <span aria-hidden="true">🔍</span>
                    <span data-testid="language-search">{typed}</span>
                    <i className="h-[18px] w-0.5 animate-[menulabs-blink_1s_infinite] bg-(--pomegranate)" />
                  </div>
                  <ul className="m-0 grid list-none gap-1 p-0">
                    {/* A language that no longer matches fades out of the flow at once,
                        and the ones left glide up into its place. */}
                    <AnimatePresence initial={false} mode="popLayout">
                      {shownLanguages.map((sheetLanguage) => (
                        <motion.li
                          key={sheetLanguage.name}
                          layout
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={settle}
                          className={`rounded-[10px] px-2.5 py-[9px] text-sm font-semibold transition-colors duration-300 ${
                            reached('picked') &&
                            sheetLanguage.name === 'Français'
                              ? 'bg-(--ink) text-(--paper)'
                              : ''
                          }`}
                        >
                          {sheetLanguage.name}
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                  <small className="text-xs font-semibold text-(--ink-soft)">
                    {translate('moreLanguages')}
                  </small>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <motion.div
          key={`ticket-${orderNumber}`}
          data-testid="kitchen-ticket"
          initial={round === 0 && !ordered ? false : { y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="absolute top-10 right-0 z-[3] w-[220px] rounded-t-md bg-(--paper) px-4 pt-4 pb-3.5 font-mono text-[12.5px] leading-normal text-(--ink) shadow-(--shadow-soft) after:absolute after:inset-x-0 after:-bottom-2 after:h-2 after:bg-[radial-gradient(circle_at_8px_0,var(--paper)_6px,transparent_6.5px)] after:bg-size-[16px_8px] after:bg-repeat-x after:content-[''] max-[520px]:static max-[520px]:w-full max-[520px]:max-w-[300px]"
        >
          <div className="mb-1.5 flex justify-between border-b border-dashed border-(--ink-soft) pb-1.5 font-bold">
            <span>{translate('ticketOrder', { number: orderNumber })}</span>
            <span>{translate('ticketTable')}</span>
          </div>
          <span className="mb-1 inline-block rounded bg-(--ink) px-1.5 py-px font-bold text-(--paper)">
            {translate('ticketPosition')}
          </span>
          <ul className="m-0 list-none p-0">
            {(translate.raw('ticketLines') as string[]).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          key={`notice-${orderNumber}`}
          initial={
            round === 0 && !ordered ? false : { scale: 0.85, opacity: 0 }
          }
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 18 }}
          className="absolute right-0 bottom-[72px] z-[4] flex w-[230px] items-center gap-2.5 rounded-2xl border border-(--line) bg-(--paper) px-3.5 py-3 shadow-(--shadow-soft) max-[520px]:static max-[520px]:w-full max-[520px]:max-w-[300px]"
        >
          <span
            aria-hidden="true"
            className="grid size-9 flex-none place-items-center rounded-[10px] bg-(--apricot) text-lg"
          >
            🧾
          </span>
          <div>
            <b className="block text-sm">{translate('noticeTitle')}</b>
            <small className="text-[12.5px] text-(--ink-soft)">
              {translate('noticeText')}
            </small>
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}

/**
 * A text of the guest's menu that fades out and back in another language — row by row,
 * so the menu turns over from the top and never jumps.
 */
function Swapped({
  text,
  language,
  row = 0,
}: {
  text: MenuText;
  language: keyof MenuText;
  row?: number;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={language}
        lang={language}
        initial={{ opacity: 0, y: 5, filter: 'blur(3px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: 5, filter: 'blur(3px)' }}
        transition={{ duration: 0.4, ease: 'easeOut', delay: row * 0.07 }}
        className="inline-block"
      >
        {text[language]}
      </motion.span>
    </AnimatePresence>
  );
}
