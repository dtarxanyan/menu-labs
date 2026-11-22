'use client';

import { motion } from 'motion/react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { printedMenu } from './ai-demo-content';
import { AiBar, AiChip, ResultDish } from './ai-phone-parts';
import { useScenario, type ScenarioStep } from './use-scenario';

const steps = [
  { name: 'scanning', at: 0 },
  { name: 'read0', at: 300 },
  { name: 'read1', at: 1100 },
  { name: 'read2', at: 1900 },
  { name: 'read3', at: 2700 },
  { name: 'scanned', at: 3500 },
  { name: 'result', at: 4000 },
  { name: 'scrolled', at: 6300 },
] as const satisfies readonly ScenarioStep<string>[];

type Step = (typeof steps)[number]['name'];

const readSteps = ['read0', 'read1', 'read2', 'read3'] as const;

/** The length of this demo, as the AI section's rotation shows it. */
export const menuScanDemoLength = 9000;

/** The finished menu's categories and their dishes, by their texts' keys. */
const resultCategories = [
  { key: 'hot', dishes: ['khorovats', 'tolma'] },
  { key: 'bakery', dishes: ['khachapuri', 'gata'] },
] as const;

type CategoryKey = (typeof resultCategories)[number]['key'];

/** How each piece of the finished menu rises into place, one after another. */
function rise(delay: number) {
  return {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, ease: 'easeOut', delay },
  } as const;
}

/**
 * "AI builds your menu" (SPEC-0002, FR34; the mock-up): the camera reads a printed
 * Armenian menu, row by row, while the steps tick; then the finished menu rises into
 * place, in the page's language, and scrolls to its second category.
 */
export function MenuScanDemo() {
  const translate = useTranslations('landing.ai');
  const { reached, ref } = useScenario<Step>(steps, menuScanDemoLength);
  const readCount = readSteps.filter((step) => reached(step)).length;
  const meter = reached('scanned') ? 100 : readCount * 24;

  return (
    <div ref={ref} className="flex h-full flex-col gap-2.5">
      {reached('result') ? (
        <ResultMenu scrolled={reached('scrolled')} />
      ) : (
        <>
          <AiBar title={translate('scan.stepOne')}>
            <AiChip live>{translate('scan.reading')}</AiChip>
          </AiBar>
          {/* The camera's view: the menu lying on a wooden table, framed by the
              camera's corners, the scan line sweeping over it. */}
          <div className="relative overflow-hidden rounded-2xl bg-(--table-dark) bg-[repeating-linear-gradient(98deg,var(--table-grain)_0_2px,transparent_2px_11px),linear-gradient(140deg,var(--table-light),var(--table-dark))] px-6 py-4">
            {(
              [
                'top-2 left-2 rounded-tl-md border-r-0 border-b-0',
                'top-2 right-2 rounded-tr-md border-b-0 border-l-0',
                'bottom-2 left-2 rounded-bl-md border-t-0 border-r-0',
                'right-2 bottom-2 rounded-br-md border-t-0 border-l-0',
              ] as const
            ).map((corner) => (
              <span
                key={corner}
                aria-hidden="true"
                className={`absolute z-[2] size-[18px] border-[3px] border-(--paper)/90 ${corner}`}
              />
            ))}
            <PrintedMenu foundRows={readCount} />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 z-[2] h-[3px] animate-[menulabs-beam_1.6s_ease-in-out_2_alternate] bg-(--scan-green) opacity-0 shadow-(--shadow-beam)"
            />
          </div>
          <ul className="m-0 grid list-none gap-1.5 p-0 text-[12.5px] leading-snug font-semibold text-(--ink-soft)">
            {(translate.raw('scan.steps') as string[]).map((text, index) => {
              const done = index < readCount - 1 || reached('scanned');
              const active = !done && index === readCount - 1;
              return (
                <li
                  key={text}
                  className={`flex items-center gap-2 ${done || active ? 'text-(--ink)' : ''}`}
                >
                  {done ? (
                    <span
                      aria-hidden="true"
                      className="grid size-4 flex-none place-items-center rounded-full bg-(--mint) text-[10px] font-extrabold text-(--paper)"
                    >
                      ✓
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`size-4 flex-none rounded-full border-2 ${
                        active
                          ? 'animate-spin border-(--pomegranate) border-t-transparent'
                          : 'border-(--line)'
                      }`}
                    />
                  )}
                  {text}
                </li>
              );
            })}
          </ul>
          <div className="mt-auto h-1.5 overflow-hidden rounded-full bg-(--paper-tint)">
            <motion.span
              className="block h-full bg-linear-to-r from-(--pomegranate) to-(--apricot)"
              initial={false}
              animate={{ width: `${meter}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          </div>
        </>
      )}
    </div>
  );
}

/**
 * The restaurant's printed menu as it lies on the table: a burgundy leather folder with a
 * gold line round its edge, a cream page inside with its own fine frame, a ribbon
 * marking it — and its rows lit as the AI reads them.
 */
function PrintedMenu({ foundRows }: { foundRows: number }) {
  let row = 0;
  return (
    <div className="relative -rotate-[2deg] rounded-[7px] bg-linear-160 from-(--cover-light) to-(--cover-dark) p-[9px] shadow-(--shadow-book) ring-1 ring-(--cover-edge) ring-inset">
      {/* The ribbon, hanging from the folder's top edge. */}
      <span
        aria-hidden="true"
        className="absolute -top-1 right-7 z-[1] h-9 w-2.5 bg-(--gold) [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]"
      />
      <div className="relative rounded-[3px] border border-(--cover-dark)/30 bg-(--paper-card) shadow-(--shadow-page)">
        <div className="m-[5px] grid gap-[5px] rounded-[2px] border border-(--gold)/55 px-2.5 pt-2.5 pb-3 font-serif text-(--paper-ink)">
          <div className="grid justify-items-center leading-[1.1]">
            <small className="text-[8px] tracking-[0.34em]">
              {printedMenu.brand}
            </small>
            <b className="text-[15px] font-bold italic">{printedMenu.name}</b>
            <span className="text-[9px] text-(--gold)">
              {printedMenu.ornament}
            </span>
          </div>
          {printedMenu.sections.map((section) => (
            <div key={section.title} className="grid gap-1">
              <div className="mt-0.5 border-b border-(--paper-line) pb-0.5 text-center text-[8px] font-semibold tracking-[0.2em] text-(--cover-light)">
                {section.title}
              </div>
              {section.items.map((item) => {
                const found = row++ < foundRows;
                return (
                  <div
                    key={item.name}
                    data-found={found}
                    className={`flex items-center gap-[7px] rounded-[5px] p-0.5 transition-[background,box-shadow] duration-300 ${
                      found
                        ? 'bg-(--scan-green)/25 shadow-[0_0_0_1.5px_var(--mint)]'
                        : ''
                    }`}
                  >
                    <Image
                      src={item.photo}
                      alt=""
                      width={28}
                      height={28}
                      className="size-7 flex-none rounded-full object-cover shadow-[0_0_0_1.5px_var(--paper-card),0_0_0_2.5px_var(--gold)]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="m-0 flex items-baseline gap-[3px] text-[11px]">
                        <b className="font-bold">{item.name}</b>
                        <i className="flex-1 -translate-y-[3px] border-b border-dotted border-(--paper-ink-soft)" />
                        <span className="font-semibold">{item.price}</span>
                      </p>
                      <small className="block text-[9px] text-(--paper-ink-soft) italic">
                        {item.description}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The finished menu, in the page's language: its head, categories and dishes. */
function ResultMenu({ scrolled }: { scrolled: boolean }) {
  const translate = useTranslations('landing.ai');
  const list = useRef<HTMLDivElement>(null);
  const headers = useRef<Partial<Record<CategoryKey, HTMLHeadingElement>>>({});
  const [shownCategory, setShownCategory] = useState<CategoryKey>('hot');

  function scrollTo(category: CategoryKey) {
    const header = headers.current[category];
    // jsdom has no scrolling; a browser always does.
    list.current?.scrollTo?.({
      top: (header?.offsetTop ?? 0) - (list.current?.offsetTop ?? 0),
      behavior: 'smooth',
    });
    setShownCategory(category);
  }

  useEffect(() => {
    if (scrolled) {
      const header = headers.current.bakery;
      list.current?.scrollTo?.({
        top: (header?.offsetTop ?? 0) - (list.current?.offsetTop ?? 0),
        behavior: 'smooth',
      });
    }
  }, [scrolled]);

  /** The category whose header has reached the top of the list is the one shown. */
  function markShownCategory() {
    const scrollTop = list.current?.scrollTop ?? 0;
    const listTop = list.current?.offsetTop ?? 0;
    let current: CategoryKey = 'hot';
    for (const { key } of resultCategories) {
      const header = headers.current[key];
      if (header && header.offsetTop - listTop <= scrollTop + 24) {
        current = key;
      }
    }
    setShownCategory(current);
  }

  let dishIndex = 0;
  return (
    <div className="relative flex h-full flex-col gap-2.5 overflow-hidden">
      <motion.div {...rise(0)}>
        <AiBar title={translate('scan.stepTwo')}>
          <AiChip>{translate('scan.created')}</AiChip>
        </AiBar>
      </motion.div>
      <motion.div {...rise(0.05)} className="grid gap-0.5">
        <b className="font-(family-name:--font-display) text-[17px] leading-tight font-bold">
          Bistro Verde
        </b>
        <small className="text-[12.5px] font-semibold text-(--ink-soft)">
          {translate('scan.menuName')}
        </small>
      </motion.div>
      <motion.div
        {...rise(0.1)}
        role="group"
        aria-label={translate('scan.categoriesLabel')}
        className="flex flex-none gap-1.5 overflow-x-auto [scrollbar-width:none]"
      >
        {resultCategories.map(({ key }) => (
          <button
            key={key}
            type="button"
            onClick={() => scrollTo(key)}
            aria-pressed={shownCategory === key}
            className={`flex-none rounded-full px-3 py-2 text-xs leading-none font-bold transition-colors duration-200 ${
              shownCategory === key
                ? 'bg-(--ink) text-(--paper)'
                : 'bg-(--paper-tint) text-(--ink-soft)'
            }`}
          >
            {translate(`scan.${key}`)}
          </button>
        ))}
      </motion.div>
      <div
        ref={list}
        onScroll={markShownCategory}
        className="grid min-h-0 flex-1 content-start gap-2 overflow-y-auto pb-1 [scrollbar-width:none]"
      >
        {resultCategories.map(({ key, dishes }, categoryIndex) => (
          <div key={key} className="contents">
            <motion.h4
              {...rise(categoryIndex === 0 ? 0.15 : 0.5)}
              ref={(header: HTMLHeadingElement | null) => {
                if (header) {
                  headers.current[key] = header;
                }
              }}
              className="mt-1 flex items-baseline justify-between font-(family-name:--font-display) text-[13px] leading-tight font-bold"
            >
              <span>{translate(`scan.${key}`)}</span>
              <small className="font-(family-name:--font-body) text-[11.5px] leading-none font-semibold text-(--ink-soft)">
                {translate('scan.dishCount', { count: dishes.length })}
              </small>
            </motion.h4>
            {dishes.map((dish) => (
              <motion.div
                key={dish}
                {...rise([0.25, 0.4, 0.6, 0.75][dishIndex++])}
              >
                <ResultDish dish={dish} />
              </motion.div>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-auto rounded-[14px] bg-(--pomegranate) p-[13px] text-center text-sm font-extrabold text-(--on-pomegranate)">
        {translate('scan.publish')}
      </div>
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,var(--shine)_50%,transparent_65%)]"
        initial={{ x: '-120%' }}
        animate={{ x: '120%' }}
        transition={{ duration: 1.1, ease: 'easeOut', delay: 0.6 }}
      />
      <motion.div
        aria-hidden="true"
        className="absolute bottom-[64px] left-1/2 w-max max-w-[calc(100%-16px)] rounded-2xl bg-(--mint) px-3.5 py-2.5 text-center text-[13px] leading-snug font-bold text-(--paper) shadow-(--shadow-toast)"
        initial={{ opacity: 0, x: '-50%', y: 10 }}
        animate={{ opacity: [0, 1, 1, 0], y: [10, 0, 0, 6] }}
        transition={{ duration: 2.6, delay: 0.9, times: [0, 0.15, 0.8, 1] }}
      >
        {translate('scan.toast')}
      </motion.div>
    </div>
  );
}
