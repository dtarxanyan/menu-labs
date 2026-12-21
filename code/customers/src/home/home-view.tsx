import type { GuestMenusData } from '@menu-labs/shared/api';
import { Header } from '@menu-labs/shared/ui/sections/header/header';
import { MenuList } from '@menu-labs/shared/ui/sections/menu-list/menu-list';
import { useTranslations } from 'next-intl';
import { EditButton } from '@/editing/edit-button';
import { LanguageSwitcher } from '@/language/language-switcher';
import { menuAddress } from '@/menu/menu-address';
import { CurrentTable } from '@/spot/current-table';

/**
 * The restaurant's home page: its name, the language switcher, its published menus as
 * links — no jump, even to a single one (SPEC-0002, FR13) — each drawn by the restaurant's
 * chosen variant (FR29).
 */
export function HomeView({ home }: { home: GuestMenusData }) {
  const translate = useTranslations('home');
  return (
    <main className="mx-auto w-full max-w-[640px] px-4 pb-16">
      <Header
        variant={home.componentVariants.header}
        restaurantName={home.restaurant.name}
        title={home.restaurant.name}
        currentTable={<CurrentTable />}
        languageSwitcher={<LanguageSwitcher />}
        actions={<EditButton />}
      />
      <MenuList
        variant={home.componentVariants.menuList}
        menus={home.menus.map((menu) => ({
          name: menu.name,
          address: menuAddress(menu.slug),
        }))}
        emptyText={translate('menuComingSoon')}
      />
    </main>
  );
}
