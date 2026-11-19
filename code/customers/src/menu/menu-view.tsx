'use client';

import type { ImageProportion } from '@menu-labs/shared/api';
import { BottomBar } from '@menu-labs/shared/ui/bottom-bar';
import { MenusSheet } from '@menu-labs/shared/ui/menus-sheet';
import { Dish } from '@menu-labs/shared/ui/sections/dish/dish';
import { DishList } from '@menu-labs/shared/ui/sections/dish-list/dish-list';
import { Header } from '@menu-labs/shared/ui/sections/header/header';
import { ViewSwitch } from '@menu-labs/shared/ui/view-switch';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LanguageSwitcher } from '@/language/language-switcher';
import type { MenuPage } from '@/menu/load-menu-page';
import { menuAddress } from '@/menu/menu-address';
import {
  menuViewCookieLifetimeSeconds,
  menuViewCookieName,
  type MenuViewChoice,
} from '@/menu/menu-view-cookie';
import { formatPrice } from '@/menu/price';

// The presets' widths (ADR-0024): the frame's height follows the kind's proportion.
const cardWidth = 600;
const thumbnailWidth = 160;

function sizeAt(width: number, proportion: ImageProportion) {
  return {
    width,
    height: Math.round((width * proportion.height) / proportion.width),
  };
}

/**
 * A menu's page: the header, the categories with their dishes in the guest's view, and the
 * bottom bar — the menus sheet when there is another menu, the view switch. The view
 * changes here at once, with no request; the cookie keeps it for the next visit
 * (ML-0018 planning).
 */
export function MenuView({
  page,
  initialView,
}: {
  page: MenuPage;
  initialView: MenuViewChoice;
}) {
  const translate = useTranslations('menu');
  const [view, setView] = useState(initialView);
  const { menu, menus } = page;
  const variants = menu.componentVariants;
  const proportions = menu.imageProportions;

  const chooseView = (chosen: MenuViewChoice) => {
    setView(chosen);
    // Written by the page, so not HttpOnly; it holds nothing secret.
    document.cookie = `${menuViewCookieName}=${chosen}; Path=/; Max-Age=${menuViewCookieLifetimeSeconds}; SameSite=Lax`;
  };

  return (
    <main className="mx-auto w-full max-w-[640px] px-4 pb-24">
      <Header
        variant={variants.header}
        restaurantName={menu.restaurant.name}
        restaurantHomeAddress="/"
        title={menu.menu.name}
        languageSwitcher={<LanguageSwitcher />}
      />
      <DishList
        variant={variants.dishList}
        view={view}
        imageVariant={variants.image}
        emptyText={translate('nothingRightNow')}
        categoryBarLabels={{
          categories: translate('categoryBar.categories'),
          previous: translate('categoryBar.previous'),
          next: translate('categoryBar.next'),
        }}
        categories={menu.categories.map((category) => ({
          id: category.id,
          name: category.name,
          description: category.description,
          dishCountText: translate('dishCount', {
            count: category.dishes.length,
          }),
          cover: category.image && {
            address: category.image.card,
            ...sizeAt(cardWidth, proportions.category),
          },
          dishes: category.dishes.map((dish) => (
            <Dish
              key={dish.id}
              variant={variants.dish}
              view={view}
              imageVariant={variants.image}
              name={dish.name}
              description={dish.description}
              price={formatPrice(dish.price, menu.restaurant.currency)}
              image={
                dish.image &&
                (view === 'photos'
                  ? {
                      address: dish.image.card,
                      ...sizeAt(cardWidth, proportions.dish),
                    }
                  : {
                      address: dish.image.thumbnail,
                      ...sizeAt(thumbnailWidth, proportions.dish),
                    })
              }
            />
          )),
        }))}
      />
      <BottomBar
        start={
          menus.length > 1 && (
            <MenusSheet
              label={translate('menus')}
              menus={menus.map((candidate) => ({
                name: candidate.name,
                address: menuAddress(candidate.slug),
                current: candidate.slug === menu.menu.slug,
              }))}
              homeLink={{ label: translate('homePage'), address: '/' }}
            />
          )
        }
        end={
          <ViewSwitch
            value={view}
            onChange={chooseView}
            labels={{
              group: translate('view.label'),
              photos: translate('view.photos'),
              list: translate('view.list'),
            }}
          />
        }
      />
    </main>
  );
}
