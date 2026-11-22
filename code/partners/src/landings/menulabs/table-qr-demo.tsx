'use client';

import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { MenulabsLogo } from './menulabs-logo';

/** The address a table's code opens in the demo: Bistro Verde's menu, at that table. */
function tableAddress(table: number) {
  return `https://bistro-verde.menulabs.com/menu/main?table=${table}`;
}

/** A table number from what was typed: a whole number from 1 to 999, 1 when none. */
function tableFrom(typed: string) {
  const number = Number.parseInt(typed, 10);
  return Number.isNaN(number) ? 1 : Math.min(999, Math.max(1, number));
}

/**
 * The QR section's demo (SPEC-0002, FR34; the mock-up): a table card with its own QR
 * code, an NFC tag beside it, and the table's number — the visitor types another, and
 * the code and the card change to that table's at once.
 */
export function TableQrDemo() {
  const translate = useTranslations('landing.qr');
  const inputId = useId();
  const [typed, setTyped] = useState('7');
  const table = tableFrom(typed);

  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <div className="grid w-[230px] justify-items-center gap-3 rounded-(--radius) border border-(--line) bg-(--paper) p-5 text-center shadow-(--shadow-soft)">
        <MenulabsLogo word={false} />
        <QRCodeSVG
          value={tableAddress(table)}
          size={168}
          fgColor="currentColor"
          bgColor="transparent"
          role="img"
          aria-label={translate('codeLabel', { number: table })}
          data-address={tableAddress(table)}
          className="text-(--ink)"
        />
        <b className="font-(family-name:--font-display) text-base leading-tight font-bold">
          {translate('tentTitle', { number: table })}
        </b>
        <small className="font-semibold text-(--ink-soft)">
          {translate('tentHint')}
        </small>
      </div>
      <div className="grid justify-items-center gap-5">
        <div className="relative grid size-[150px] place-items-center rounded-full border border-(--line) bg-[radial-gradient(circle_at_35%_30%,var(--paper),var(--paper-tint))] text-center text-[13px] font-extrabold shadow-(--shadow-soft) after:absolute after:-inset-3.5 after:animate-[menulabs-ripple_2.4s_ease-out_infinite] after:rounded-full after:border-2 after:border-(--apricot) after:opacity-60 after:content-['']">
          <span>
            {translate('nfcFirst')}
            <br />
            {translate('nfcSecond')}
          </span>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={inputId} className="text-sm font-bold">
            {translate('tableNumber')}
          </label>
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-11 w-[120px] rounded-xl border border-(--line) bg-(--paper) px-3.5 text-base font-semibold text-(--ink)"
          />
        </div>
      </div>
    </div>
  );
}
