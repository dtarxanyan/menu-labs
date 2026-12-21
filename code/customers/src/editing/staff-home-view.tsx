'use client';

import type { StaffMenusData } from '@menu-labs/shared/api';
import { AddButton } from '@menu-labs/shared/ui/editing/add-button';
import { OrderField } from '@menu-labs/shared/ui/editing/order-field';
import { PublishRow } from '@menu-labs/shared/ui/editing/publish-row';
import { ReasonBadges } from '@menu-labs/shared/ui/editing/reason-badges';
import { SortableGrip } from '@menu-labs/shared/ui/editing/sortable-grip';
import { SortableList } from '@menu-labs/shared/ui/editing/sortable-list';
import { Header } from '@menu-labs/shared/ui/sections/header/header';
import { MenuList } from '@menu-labs/shared/ui/sections/menu-list/menu-list';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LanguageSwitcher } from '@/language/language-switcher';
import { menuAddress } from '@/menu/menu-address';
import { CurrentTable } from '@/spot/current-table';
import type { HomeEdits } from './edits';
import { useOrderLabels } from './order-labels';

/**
 * The restaurant's home page as staff edit it: every menu not deleted, the unpublished
 * marked, and the tools of the edits allowed here (SPEC-0002, FR20; ML-0019 planning).
 */
export function StaffHomeView({
  home,
  edits,
  headerActions,
}: {
  home: StaffMenusData;
  edits: HomeEdits;
  /** Beside the language switcher: "Edit", on a page not yet in edit mode. */
  headerActions?: ReactNode;
}) {
  const translate = useTranslations('editing');
  const translateHome = useTranslations('home');
  const notPublished = translate('marks.notPublished');
  const orderLabels = useOrderLabels();
  const { moveMenu } = edits;
  const menuIdByAddress = new Map(
    home.menus.map((menu) => [menuAddress(menu.slug), menu.id]),
  );
  return (
    <main className="mx-auto w-full max-w-[640px] px-4 pb-16">
      <Header
        variant={home.componentVariants.header}
        restaurantName={home.restaurant.name}
        title={home.restaurant.name}
        currentTable={<CurrentTable />}
        languageSwitcher={<LanguageSwitcher />}
        actions={headerActions}
      />
      {!home.restaurant.published && <ReasonBadges texts={[notPublished]} />}
      {edits.publishRestaurant && (
        <PublishRow
          label={translate('publish.restaurant')}
          description={translate(
            home.restaurant.published
              ? 'publish.guestsSeeIt'
              : 'publish.guestsSee404',
          )}
          published={home.restaurant.published}
          onPublishedChange={edits.publishRestaurant}
        />
      )}
      <MenuList
        variant={home.componentVariants.menuList}
        menus={home.menus.map((menu, index) => ({
          name: menu.name,
          address: menuAddress(menu.slug),
          badges: !menu.published && <ReasonBadges texts={[notPublished]} />,
          after: moveMenu && (
            <OrderField
              sortOrder={index + 1}
              count={home.menus.length}
              labels={orderLabels.field}
              onMove={(sortOrder) => moveMenu(menu.id, sortOrder)}
              handle={<SortableGrip />}
            />
          ),
        }))}
        // Menus are dragged by the grip in their order strip (ML-0020 planning).
        arrange={
          moveMenu &&
          ((cards) => (
            <SortableList
              labels={orderLabels.list}
              onMove={moveMenu}
              items={cards.map(({ address, card }) => ({
                id: menuIdByAddress.get(address) ?? address,
                content: card,
              }))}
            />
          ))
        }
        emptyText={translateHome('menuComingSoon')}
        after={
          edits.addMenu && (
            <AddButton label={translate('add.menu')} onClick={edits.addMenu} />
          )
        }
      />
    </main>
  );
}
