import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

type AreaCardProps = {
  name: string;
  spotCount: number;
  /** The area's menu line; none for "No area", which has no menu. */
  menu?: ReactNode;
  /** The area's "⋯", when it has one. */
  actions?: ReactNode;
  /** The tables' rows. */
  children: ReactNode;
};

/** One area: its name, how many tables, its menu and its actions, then its tables. */
export function AreaCard({
  name,
  spotCount,
  menu,
  actions,
  children,
}: AreaCardProps) {
  const translate = useTranslations('tables');
  return (
    <section aria-label={name} className="rounded-xl border">
      <div className="flex items-start gap-3 rounded-t-xl bg-muted/50 py-3 ps-4 pe-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">
            {name}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              · {translate('tableCount', { count: spotCount })}
            </span>
          </h2>
          {menu && (
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <span>{translate('areaMenu')}:</span>
              <span className="text-foreground">{menu}</span>
            </div>
          )}
        </div>
        {actions}
      </div>
      {spotCount === 0 ? (
        <p className="border-t px-4 py-3 text-sm text-muted-foreground">
          {translate('noTablesYet')}
        </p>
      ) : (
        <ul>{children}</ul>
      )}
    </section>
  );
}
