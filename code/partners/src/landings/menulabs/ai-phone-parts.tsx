'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { dishPhotos, dishPrices } from './ai-demo-content';

/* What the AI section's phone screens share: their top bar, its chip, a dish's row. */

/** A screen's top bar: its title, and a chip on the right. */
export function AiBar({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-(--line) pb-2 font-(family-name:--font-display) text-sm leading-tight font-bold">
      <span className="min-w-0 truncate">{title}</span>
      {children}
    </div>
  );
}

/** A small rounded label: mint for what is done, pomegranate while the AI is at work. */
export function AiChip({
  children,
  live = false,
}: {
  children: ReactNode;
  live?: boolean;
}) {
  return (
    <span
      className={`flex-none rounded-full px-[9px] py-1.5 font-(family-name:--font-body) text-[11px] leading-none font-bold whitespace-nowrap ${
        live
          ? 'bg-(--pomegranate-soft) text-(--pomegranate)'
          : 'bg-(--mint-soft) text-(--mint)'
      }`}
    >
      {children}
    </span>
  );
}

/** One dish of the owner's menu: its photo, name, description and price. */
export function ResultDish({
  dish,
  children,
  highlighted = false,
}: {
  dish: keyof typeof dishPhotos;
  children?: ReactNode;
  highlighted?: boolean;
}) {
  const translate = useTranslations('landing.ai.dishes');
  return (
    <div
      className={`flex gap-2.5 rounded-[14px] border bg-(--paper) p-[7px] ${
        highlighted
          ? 'items-start border-(--mint) shadow-[0_0_0_3px_var(--mint-soft)]'
          : 'items-center border-(--line)'
      }`}
    >
      <Image
        src={dishPhotos[dish]}
        alt=""
        width={54}
        height={54}
        className="size-[54px] flex-none rounded-xl object-cover"
      />
      <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-0.5">
        <b className="text-sm">{translate(`${dish}.name`)}</b>
        <em className="col-start-2 row-start-1 text-[13px] font-extrabold not-italic">
          {dishPrices[dish]}
        </em>
        <small className="col-start-1 truncate text-xs text-(--ink-soft)">
          {translate(`${dish}.description`)}
        </small>
        {children}
      </div>
    </div>
  );
}
