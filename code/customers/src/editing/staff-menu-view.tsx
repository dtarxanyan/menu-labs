'use client';

import type {
  StaffMenuCategory,
  StaffMenuData,
  StaffMenuDish,
} from '@menu-labs/shared/api';
import { AddButton } from '@menu-labs/shared/ui/editing/add-button';
import { HiddenVeil } from '@menu-labs/shared/ui/editing/hidden-veil';
import {
  ItemTools,
  type ItemTool,
} from '@menu-labs/shared/ui/editing/item-tools';
import { PublishRow } from '@menu-labs/shared/ui/editing/publish-row';
import { ReasonBadges } from '@menu-labs/shared/ui/editing/reason-badges';
import { Dish } from '@menu-labs/shared/ui/sections/dish/dish';
import { DishList } from '@menu-labs/shared/ui/sections/dish-list/dish-list';
import { Header } from '@menu-labs/shared/ui/sections/header/header';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LanguageSwitcher } from '@/language/language-switcher';
import { cardWidth, sizeAt } from '@/menu/image-size';
import { formatPrice } from '@/menu/price';
import type { MenuEdits } from './edits';
import { categoryMarks, dishMarks, type MarkTexts } from './hidden-marks';

/**
 * A menu as staff edit it: the guest's look, with everything not deleted, a grey veil and
 * marks on what a guest does not see, and the tools of the edits allowed here (SPEC-0002,
 * FR20; ML-0019 planning, agreed on the mock-up). Always the photos view: the tools sit
 * on the photos.
 */
export function StaffMenuView({
  menu,
  edits,
  headerActions,
}: {
  menu: StaffMenuData;
  edits: MenuEdits;
  /** Beside the language switcher: "Edit", on a page not yet in edit mode. */
  headerActions?: ReactNode;
}) {
  const translate = useTranslations('editing');
  const translateMenu = useTranslations('menu');
  const variants = menu.componentVariants;
  const proportions = menu.imageProportions;
  const markTexts: MarkTexts = {
    dishHidden: translate('marks.dishHidden'),
    categoryHidden: translate('marks.categoryHidden'),
    hiddenInThisMenu: translate('marks.hiddenInThisMenu'),
    outsideTimeWindow: (window) => translate('marks.outsideTimeWindow', window),
    empty: translate('marks.empty'),
  };

  const dishTools = (dish: StaffMenuDish): ItemTool[] => [
    ...(dish.shown && edits.hideDish
      ? [
          {
            kind: 'hide' as const,
            label: translate('tools.hideDish'),
            onClick: () => edits.hideDish?.(dish),
          },
        ]
      : []),
    ...(!dish.shown && edits.showDish
      ? [
          {
            kind: 'show' as const,
            label: translate('tools.showDish'),
            onClick: () => edits.showDish?.(dish),
          },
        ]
      : []),
    ...(edits.editDish
      ? [
          {
            kind: 'edit' as const,
            label: translate('tools.editDish'),
            onClick: () => edits.editDish?.(dish),
          },
        ]
      : []),
  ];
  const categoryTools = (category: StaffMenuCategory): ItemTool[] => [
    ...(category.shown && edits.hideCategory
      ? [
          {
            kind: 'hide' as const,
            label: translate('tools.hideCategory'),
            onClick: () => edits.hideCategory?.(category),
          },
        ]
      : []),
    ...(!category.shown && edits.showCategory
      ? [
          {
            kind: 'show' as const,
            label: translate('tools.showCategory'),
            onClick: () => edits.showCategory?.(category),
          },
        ]
      : []),
    ...(edits.editCategory
      ? [
          {
            kind: 'edit' as const,
            label: translate('tools.editCategory'),
            onClick: () => edits.editCategory?.(category),
          },
        ]
      : []),
  ];

  const dishSize = sizeAt(cardWidth, proportions.dish);

  return (
    <main className="mx-auto w-full max-w-[640px] px-4 pb-24">
      <Header
        variant={variants.header}
        restaurantName={menu.restaurant.name}
        restaurantHomeAddress="/"
        title={menu.menu.name}
        languageSwitcher={<LanguageSwitcher />}
        actions={headerActions}
        titleTools={
          edits.editMenu && (
            <ItemTools
              placement="inline"
              tools={[
                {
                  kind: 'edit',
                  label: translate('tools.editMenu'),
                  onClick: edits.editMenu,
                },
              ]}
            />
          )
        }
      />
      {!menu.menu.published && (
        <ReasonBadges texts={[translate('marks.notPublished')]} />
      )}
      {edits.publishMenu && (
        <PublishRow
          label={translate('publish.menu')}
          description={translate(
            menu.menu.published
              ? 'publish.guestsSeeIt'
              : 'publish.guestsSee404',
          )}
          published={menu.menu.published}
          onPublishedChange={edits.publishMenu}
        />
      )}
      <DishList
        variant={variants.dishList}
        view="photos"
        imageVariant={variants.image}
        emptyText={translateMenu('nothingRightNow')}
        categoryBarLabels={{
          categories: translateMenu('categoryBar.categories'),
          previous: translateMenu('categoryBar.previous'),
          next: translateMenu('categoryBar.next'),
        }}
        after={
          edits.addCategory && (
            <AddButton
              label={translate('add.category')}
              onClick={edits.addCategory}
            />
          )
        }
        categories={menu.categories.map((category) => {
          const marks = categoryMarks(category, markTexts);
          const [veiled, ...others] = category.image ? marks : [];
          return {
            id: category.id,
            name: category.name,
            description: category.description,
            dishCountText: translateMenu('dishCount', {
              count: category.dishes.filter(
                (dish) => dish.hiddenFromGuestsBecause.length === 0,
              ).length,
            }),
            cover: category.image && {
              address: category.image.card,
              ...sizeAt(cardWidth, proportions.category),
            },
            veil: veiled && (
              <HiddenVeil reason={veiled.reason} text={veiled.text} compact />
            ),
            badges: (
              <ReasonBadges
                texts={(category.image ? others : marks).map(
                  (mark) => mark.text,
                )}
              />
            ),
            tools: <ItemTools tools={categoryTools(category)} />,
            after: edits.addDish && (
              <AddButton
                label={translate('add.dish')}
                onClick={() => edits.addDish?.(category)}
              />
            ),
            dishes: category.dishes.map((dish) => {
              const [mark] = dishMarks(dish.hiddenFromGuestsBecause, markTexts);
              const veil = mark && (
                <HiddenVeil reason={mark.reason} text={mark.text} />
              );
              return (
                <Dish
                  key={dish.id}
                  variant={variants.dish}
                  view="photos"
                  imageVariant={variants.image}
                  name={dish.name}
                  description={dish.description}
                  price={formatPrice(dish.price, menu.restaurant.currency)}
                  image={
                    dish.image && { address: dish.image.card, ...dishSize }
                  }
                  veil={veil}
                  tools={<ItemTools tools={dishTools(dish)} />}
                  photoPlaceholder={
                    <div
                      className="relative grid place-items-center bg-muted text-[13px] text-muted-foreground"
                      style={{
                        aspectRatio: `${dishSize.width} / ${dishSize.height}`,
                      }}
                    >
                      {veil || translate('noPhoto')}
                    </div>
                  }
                />
              );
            }),
          };
        })}
      />
    </main>
  );
}
