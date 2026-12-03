import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

type SpotRowProps = {
  number: number;
  menu: ReactNode;
  /** The table's "⋯", when it has one. */
  actions?: ReactNode;
};

/**
 * One table: its name — the word for "table" in the page's language and its number,
 * the only thing stored (SPEC-0003, FR12a) — and its menu.
 */
export function SpotRow({ number, menu, actions }: SpotRowProps) {
  const translate = useTranslations('tables');
  return (
    <li className="flex min-h-12 items-center gap-3 border-t py-1 ps-4 pe-2">
      <span className="w-20 flex-none font-medium sm:w-28">
        {translate('tableName', { number })}
      </span>
      <span className="min-w-0 flex-1 text-sm">{menu}</span>
      {actions}
    </li>
  );
}
