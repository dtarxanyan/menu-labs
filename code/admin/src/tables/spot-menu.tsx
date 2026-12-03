import type {
  SpotMenu as SpotMenuData,
  StaffMenu,
} from '@menu-labs/shared/api';
import { WarningMark } from '@menu-labs/shared/ui/warning-mark';
import { useTranslations } from 'use-intl';
import { menuAddress, menuState, type ScanFallback } from './menu-state';

type SpotMenuProps = {
  menu: SpotMenuData | null;
  /** True when the menu is the table's area's, not its own. */
  fromArea: boolean;
  /** What a scan opens if this menu does not. */
  fallback: ScanFallback;
  restaurantMenus: StaffMenu[];
  homeUrl: string | null;
};

/**
 * The menu a table or an area opens: a link to it, "area menu" when it is the area's,
 * and the warning when it will not open (ML-0029, decision 4).
 */
export function SpotMenu({
  menu,
  fromArea,
  fallback,
  restaurantMenus,
  homeUrl,
}: SpotMenuProps) {
  const translate = useTranslations('tables');
  if (!menu) {
    return <span className="text-muted-foreground">{translate('noMenu')}</span>;
  }
  const state = menuState(menu, restaurantMenus);
  const scanOpens =
    fallback.opens === 'menu'
      ? translate('scanOpensMenu', { name: fallback.menuName })
      : translate('scanOpensHome');
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {state !== 'live' && (
        <WarningMark
          label={translate(
            state === 'deleted' ? 'menuDeleted' : 'menuUnpublished',
          )}
          text={translate(
            state === 'deleted' ? 'menuDeletedTip' : 'menuUnpublishedTip',
            { scanOpens },
          )}
        />
      )}
      {/* A deleted menu's page opens for nobody, so it is not a link. */}
      {state === 'deleted' || !homeUrl ? (
        <span>{menu.name}</span>
      ) : (
        <a
          href={menuAddress(homeUrl, menu.slug)}
          className="underline underline-offset-3"
        >
          {menu.name}
        </a>
      )}
      {fromArea && (
        <span className="rounded-full bg-muted px-2 text-xs">
          {translate('fromArea')}
        </span>
      )}
    </span>
  );
}
