'use client';

import type {
  StaffMenuCategory,
  StaffMenuData,
  StaffMenuDish,
} from '@menu-labs/shared/api';
import { AddButton } from '@menu-labs/shared/ui/editing/add-button';
import { HiddenVeil } from '@menu-labs/shared/ui/editing/hidden-veil';
import { OrderField } from '@menu-labs/shared/ui/editing/order-field';
import { PillButton } from '@menu-labs/shared/ui/editing/pill-button';
import {
  ItemTools,
  type ItemTool,
} from '@menu-labs/shared/ui/editing/item-tools';
import { PublishRow } from '@menu-labs/shared/ui/editing/publish-row';
import { ReasonBadges } from '@menu-labs/shared/ui/editing/reason-badges';
import { SortableGrip } from '@menu-labs/shared/ui/editing/sortable-grip';
import { SortableList } from '@menu-labs/shared/ui/editing/sortable-list';
import { Dish } from '@menu-labs/shared/ui/sections/dish/dish';
import { DishList } from '@menu-labs/shared/ui/sections/dish-list/dish-list';
import { Header } from '@menu-labs/shared/ui/sections/header/header';
import { ViewSwitch } from '@menu-labs/shared/ui/view-switch';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { LanguageSwitcher } from '@/language/language-switcher';
import { cardWidth, sizeAt, thumbnailWidth } from '@/menu/image-size';
import {
  menuViewInBrowser,
  rememberMenuView,
  type MenuViewChoice,
} from '@/menu/menu-view-cookie';
import { formatPrice } from '@/menu/price';
import { CurrentTable } from '@/spot/current-table';
import type { MenuEdits } from './edits';
import { categoryMarks, dishMarks, type MarkTexts } from './hidden-marks';
import { useOrderLabels } from './order-labels';

/**
 * A menu as staff edit it: the guest's look, with everything not deleted, a grey veil and
 * marks on what a guest does not see, and the tools of the edits allowed here (SPEC-0002,
 * FR20; ML-0019 planning, agreed on the mock-up). In the guest's two views: in the photos
 * a card closes with its place in order; in the list a row is dragged by its grip — a big
 * photo card is awkward to drag (SPEC-0002, FR23; ML-0020 planning).
 */
export function StaffMenuView({
  menu,
  edits,
  headerActions,
  onOrderCategories,
  outside,
}: {
  menu: StaffMenuData;
  edits: MenuEdits;
  /** Beside the language switcher: "Edit", on a page not yet in edit mode. */
  headerActions?: ReactNode;
  /** Opens "Order of categories", where moving them is allowed. */
  onOrderCategories?: () => void;
  /** At the page's end: "No menu" and "No category" (SPEC-0002, FR25). */
  outside?: ReactNode;
}) {
  const translate = useTranslations('editing');
  const translateMenu = useTranslations('menu');
  const variants = menu.componentVariants;
  const proportions = menu.imageProportions;
  const orderLabels = useOrderLabels();
  // Edit mode opens in the view the guest page was in, and keeps a change for it.
  const [view, setView] = useState<MenuViewChoice>(menuViewInBrowser);
  const chooseView = (chosen: MenuViewChoice) => {
    setView(chosen);
    rememberMenuView(chosen);
  };
  const { moveDish } = edits;
  const markTexts: MarkTexts = {
    dishHidden: translate('marks.dishHidden'),
    categoryHidden: translate('marks.categoryHidden'),
    hiddenInThisMenu: translate('marks.hiddenInThisMenu'),
    outsideTimeWindow: (window) => translate('marks.outsideTimeWindow', window),
    empty: translate('marks.empty'),
  };

  const dishTools = (
    dish: StaffMenuDish,
    category: StaffMenuCategory,
  ): ItemTool[] => [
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
            onClick: () => edits.editDish?.(dish, category),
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
  const thumbnailSize = sizeAt(thumbnailWidth, proportions.dish);

  const dishInPhotos = (
    category: StaffMenuCategory,
    dish: StaffMenuDish,
    index: number,
  ) => {
    const [mark] = dishMarks(dish.hiddenFromGuestsBecause, markTexts);
    const veil = mark && <HiddenVeil reason={mark.reason} text={mark.text} />;
    return (
      <Dish
        key={dish.id}
        variant={variants.dish}
        view="photos"
        imageVariant={variants.image}
        name={dish.name}
        description={dish.description}
        price={formatPrice(dish.price, menu.restaurant.currency)}
        image={dish.image && { address: dish.image.card, ...dishSize }}
        veil={veil}
        tools={<ItemTools tools={dishTools(dish, category)} />}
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
        after={
          moveDish && (
            <OrderField
              sortOrder={index + 1}
              count={category.dishes.length}
              labels={orderLabels.field}
              onMove={(sortOrder) => moveDish(category.id, dish.id, sortOrder)}
            />
          )
        }
      />
    );
  };

  const dishInList = (category: StaffMenuCategory, dish: StaffMenuDish) => {
    const marks = dishMarks(dish.hiddenFromGuestsBecause, markTexts);
    return (
      <Dish
        key={dish.id}
        variant={variants.dish}
        view="list"
        imageVariant={variants.image}
        name={dish.name}
        description={dish.description}
        price={formatPrice(dish.price, menu.restaurant.currency)}
        image={
          dish.image && { address: dish.image.thumbnail, ...thumbnailSize }
        }
        veil={
          marks.length > 0 && (
            <HiddenVeil reason={marks[0].reason} text={marks[0].text} bare />
          )
        }
        badges={
          marks.length > 0 && (
            <ReasonBadges texts={marks.map((mark) => mark.text)} />
          )
        }
        tools={
          <ItemTools placement="inline" tools={dishTools(dish, category)} />
        }
        handle={moveDish && <SortableGrip />}
      />
    );
  };

  const dishesOf = (category: StaffMenuCategory) => {
    if (view === 'photos') {
      return category.dishes.map((dish, index) =>
        dishInPhotos(category, dish, index),
      );
    }
    if (!moveDish) {
      return category.dishes.map((dish) => dishInList(category, dish));
    }
    return (
      <SortableList
        labels={orderLabels.list}
        onMove={(dishId, sortOrder) => moveDish(category.id, dishId, sortOrder)}
        items={category.dishes.map((dish) => ({
          id: dish.id,
          content: dishInList(category, dish),
        }))}
      />
    );
  };

  return (
    <main className="mx-auto w-full max-w-[640px] px-4 pb-24">
      <Header
        variant={variants.header}
        restaurantName={menu.restaurant.name}
        restaurantHomeAddress="/"
        title={menu.menu.name}
        currentTable={<CurrentTable />}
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
      <div className="-mt-1 mb-3 flex flex-wrap items-center gap-2">
        <ViewSwitch
          value={view}
          onChange={chooseView}
          labels={{
            group: translateMenu('view.label'),
            photos: translateMenu('view.photos'),
            list: translateMenu('view.list'),
          }}
        />
        {onOrderCategories && (
          <PillButton
            icon="order"
            label={translate('order.categories')}
            onClick={onOrderCategories}
          />
        )}
        {moveDish && (
          <p className="basis-full text-[13px] text-muted-foreground">
            {translate(
              view === 'photos' ? 'order.hintPhotos' : 'order.hintList',
            )}
          </p>
        )}
      </div>
      <DishList
        variant={variants.dishList}
        view={view}
        imageVariant={variants.image}
        emptyText={translateMenu('nothingRightNow')}
        categoryBarLabels={{
          categories: translateMenu('categoryBar.categories'),
          previous: translateMenu('categoryBar.previous'),
          next: translateMenu('categoryBar.next'),
        }}
        after={
          (edits.pickCategory || edits.addCategory) && (
            <AddButton
              label={translate('add.category')}
              onClick={() => (edits.pickCategory ?? edits.addCategory)?.()}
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
            // "+ Dish" offers one already made where it may, else opens a new one's sheet.
            after: (edits.pickDish || edits.addDish) && (
              <AddButton
                label={translate('add.dish')}
                onClick={() => (edits.pickDish ?? edits.addDish)?.(category)}
              />
            ),
            dishes: dishesOf(category),
          };
        })}
      />
      {outside}
    </main>
  );
}
