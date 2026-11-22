'use client';

import type { StaffMenuCategory } from '@menu-labs/shared/api';
import { OrderField } from '@menu-labs/shared/ui/editing/order-field';
import { PanelSheet } from '@menu-labs/shared/ui/editing/panel-sheet';
import { SortableGrip } from '@menu-labs/shared/ui/editing/sortable-grip';
import { SortableList } from '@menu-labs/shared/ui/editing/sortable-list';
import { useTranslations } from 'next-intl';
import { useOrderLabels } from './order-labels';

/**
 * "Order of categories": one row per category of this menu — the grip, its name, its
 * place — each move saved at once, in this menu only (SPEC-0002, FR9, FR23; ML-0020
 * planning, agreed on the mock-up). A category's big cover is not dragged on the page.
 */
export function CategoryOrderSheet({
  open,
  onOpenChange,
  menuName,
  categories,
  onMove,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  menuName: string;
  categories: StaffMenuCategory[];
  onMove: (categoryId: string, sortOrder: number) => void;
}) {
  const translate = useTranslations('editing.order');
  const translateMenu = useTranslations('menu');
  const labels = useOrderLabels();
  return (
    <PanelSheet
      open={open}
      onOpenChange={onOpenChange}
      title={translate('categories')}
      description={translate('categoriesDescription', { menu: menuName })}
      closeLabel={translate('done')}
    >
      <div className="grid gap-2">
        <SortableList
          labels={labels.list}
          onMove={onMove}
          items={categories.map((category, index) => {
            const seenDishes = category.dishes.filter(
              (dish) => dish.hiddenFromGuestsBecause.length === 0,
            ).length;
            return {
              id: category.id,
              content: (
                <div className="flex items-center gap-2.5 rounded-xl border bg-background py-2 pr-3 pl-1.5">
                  <SortableGrip />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">
                      {category.name}
                    </b>
                    <small className="block text-[13px] text-muted-foreground">
                      {translateMenu('dishCount', { count: seenDishes })}
                      {category.hiddenFromGuestsBecause.length > 0 &&
                        ` · ${translate('hiddenFromGuests')}`}
                    </small>
                  </div>
                  <OrderField
                    compact
                    sortOrder={index + 1}
                    count={categories.length}
                    labels={labels.field}
                    onMove={(sortOrder) => onMove(category.id, sortOrder)}
                  />
                </div>
              ),
            };
          })}
        />
      </div>
    </PanelSheet>
  );
}
