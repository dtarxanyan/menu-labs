'use client';

import type { StaffMenuCategory, StaffMenuData } from '@menu-labs/shared/api';
import { Input } from '@menu-labs/shared/ui/components/input';
import { AddRow } from '@menu-labs/shared/ui/editing/add-row';
import { ChoiceRow } from '@menu-labs/shared/ui/editing/choice-row';
import { PanelSheet } from '@menu-labs/shared/ui/editing/panel-sheet';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useApiClient } from '@/api/api-client-context';
import { formatPrice } from '@/menu/price';
import { callOrSignIn } from './call-or-sign-in';

/** Where "+" was pressed: a dish into one category, or a category into this menu. */
export type PickTarget =
  { kind: 'dish'; category: StaffMenuCategory } | { kind: 'category' };

type PickItem = { id: string; name: string; note: string };

type PickList =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'read'; items: PickItem[] };

/**
 * "+ Dish" / "+ Category": a new one, or one already made — any of the restaurant's not
 * deleted, in another category or menu or in none — found by its name and put in last
 * (SPEC-0002, FR22, FR25; ML-0020, agreed on the mock-up). Those already here are left
 * out. It stays mounted while "New …" is open, so "Back" finds the search as it was.
 */
export function PickSheet({
  target,
  menu,
  open,
  onNew,
  onPick,
  onClose,
}: {
  target: PickTarget;
  menu: StaffMenuData;
  open: boolean;
  /** "New …", where the person may create one. */
  onNew?: () => void;
  onPick: (item: { id: string; name: string }) => void;
  onClose: () => void;
}) {
  const translate = useTranslations('editing.pick');
  const getApiClient = useApiClient();
  const [list, setList] = useState<PickList>({ status: 'loading' });
  const [search, setSearch] = useState('');
  const forDish = target.kind === 'dish';
  const hereIds = new Set(
    target.kind === 'dish'
      ? target.category.dishes.map((dish) => dish.id)
      : menu.categories.map((category) => category.id),
  );

  // Read when the sheet is first opened: picking changes nothing until it is done.
  useEffect(() => {
    let stillOpen = true;
    const apiClient = getApiClient();
    const readPickList = async (): Promise<PickList> => {
      if (forDish) {
        const result = await callOrSignIn(apiClient, (api) =>
          api.staff.dishes.list(),
        );
        return result.outcome === 'success'
          ? {
              status: 'read',
              items: result.data.dishes.map((dish) => ({
                id: dish.id,
                name: dish.name,
                note: [
                  formatPrice(dish.price, menu.restaurant.currency),
                  dish.categories.length > 0
                    ? dish.categories
                        .map((category) => category.name)
                        .join(' · ')
                    : translate('noCategory'),
                ].join(' · '),
              })),
            }
          : { status: 'failed' };
      }
      const result = await callOrSignIn(apiClient, (api) =>
        api.staff.categories.list(),
      );
      return result.outcome === 'success'
        ? {
            status: 'read',
            items: result.data.categories.map((category) => ({
              id: category.id,
              name: category.name,
              note:
                category.menus.length > 0
                  ? translate('inMenus', {
                      menus: category.menus
                        .map((link) => link.name)
                        .join(' · '),
                    })
                  : translate('noMenu'),
            })),
          }
        : { status: 'failed' };
    };
    void readPickList().then((pickList) => stillOpen && setList(pickList));
    return () => {
      stillOpen = false;
    };
  }, [forDish, getApiClient, menu.restaurant.currency, translate]);

  const searched = search.trim().toLocaleLowerCase();
  const shown =
    list.status === 'read'
      ? list.items.filter(
          (item) =>
            !hereIds.has(item.id) &&
            item.name.toLocaleLowerCase().includes(searched),
        )
      : [];

  return (
    <PanelSheet
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={translate(forDish ? 'addDishTitle' : 'addCategoryTitle')}
      description={
        target.kind === 'dish'
          ? translate('intoCategory', { category: target.category.name })
          : translate('intoMenu', { menu: menu.menu.name })
      }
      closeLabel={translate('cancel')}
    >
      {onNew && (
        <ChoiceRow
          title={translate(forDish ? 'newDish' : 'newCategory')}
          note={translate('fromScratch')}
          onClick={onNew}
        />
      )}
      <div className="grid gap-1.5">
        <label htmlFor="pick-search" className="text-sm font-semibold">
          {translate(forDish ? 'pickDish' : 'pickCategory')}
        </label>
        <Input
          id="pick-search"
          type="search"
          autoComplete="off"
          placeholder={translate(
            forDish ? 'dishPlaceholder' : 'categoryPlaceholder',
          )}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <span className="text-[13px] text-muted-foreground">
          {translate(forDish ? 'dishHint' : 'categoryHint')}
        </span>
      </div>
      <div className="grid gap-2">
        {list.status === 'loading' && (
          <p className="text-sm text-muted-foreground">
            {translate('loading')}
          </p>
        )}
        {list.status === 'failed' && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {translate('couldNotLoad')}
          </p>
        )}
        {list.status === 'read' && shown.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {translate('nothingFound')}
          </p>
        )}
        {shown.map((item) => (
          <AddRow
            key={item.id}
            name={item.name}
            note={item.note}
            buttonLabel={translate('add')}
            onAdd={() => onPick(item)}
          />
        ))}
      </div>
    </PanelSheet>
  );
}
