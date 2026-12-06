import type { StaffArea, StaffMenu, StaffSpot } from '@menu-labs/shared/api';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { scanFallback } from './menu-state';
import { SpotMenu } from './spot-menu';

type SpotRowProps = {
  spot: StaffSpot;
  /** The table's area; null under "No area". */
  area: StaffArea | null;
  restaurantMenus: StaffMenu[];
  homeUrl: string | null;
  /** The table's "⋯". */
  actions: ReactNode;
};

/**
 * One table: its name — the word for "table" in the page's language and its number,
 * the only thing stored (SPEC-0003, FR12a) — and its menu, its own or its area's.
 */
export function SpotRow({
  spot,
  area,
  restaurantMenus,
  homeUrl,
  actions,
}: SpotRowProps) {
  const translate = useTranslations('tables');
  return (
    <li className="flex min-h-12 items-center gap-3 border-t py-1 ps-4 pe-2">
      <span className="w-20 flex-none font-medium sm:w-28">
        {translate('tableName', { number: spot.number })}
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <SpotMenu
          menu={spot.menu}
          fromArea={spot.menuFrom === 'area'}
          // Only a table's own menu has its area's to fall back on (SPEC-0003, FR18).
          fallback={
            spot.menuFrom === 'spot'
              ? scanFallback(area?.menu ?? null, restaurantMenus)
              : { opens: 'home' }
          }
          restaurantMenus={restaurantMenus}
          homeUrl={homeUrl}
        />
      </span>
      {actions}
    </li>
  );
}
