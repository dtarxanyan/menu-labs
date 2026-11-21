'use client';

import type { StaffMenusData } from '@menu-labs/shared/api';
import { AddButton } from '@menu-labs/shared/ui/editing/add-button';
import { PublishRow } from '@menu-labs/shared/ui/editing/publish-row';
import { ReasonBadges } from '@menu-labs/shared/ui/editing/reason-badges';
import { Header } from '@menu-labs/shared/ui/sections/header/header';
import { MenuList } from '@menu-labs/shared/ui/sections/menu-list/menu-list';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/language/language-switcher';
import { menuAddress } from '@/menu/menu-address';
import type { HomeEdits } from './edits';

/**
 * The restaurant's home page as staff edit it: every menu not deleted, the unpublished
 * marked, and the tools of the edits allowed here (SPEC-0002, FR20; ML-0019 planning).
 */
export function StaffHomeView({
  home,
  edits,
}: {
  home: StaffMenusData;
  edits: HomeEdits;
}) {
  const translate = useTranslations('editing');
  const translateHome = useTranslations('home');
  const notPublished = translate('marks.notPublished');
  return (
    <main className="mx-auto w-full max-w-[640px] px-4 pb-16">
      <Header
        variant={home.componentVariants.header}
        restaurantName={home.restaurant.name}
        title={home.restaurant.name}
        languageSwitcher={<LanguageSwitcher />}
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
        menus={home.menus.map((menu) => ({
          name: menu.name,
          address: menuAddress(menu.slug),
          badges: !menu.published && <ReasonBadges texts={[notPublished]} />,
        }))}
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
