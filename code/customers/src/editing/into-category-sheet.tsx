'use client';

import type { StaffDish, StaffMenuCategory } from '@menu-labs/shared/api';
import { ChoiceRow } from '@menu-labs/shared/ui/editing/choice-row';
import { PanelSheet } from '@menu-labs/shared/ui/editing/panel-sheet';
import { useTranslations } from 'next-intl';

/**
 * "Into which category?" for a dish in no category: this menu's categories, one press
 * each; the dish goes in last, once confirmed (SPEC-0002, FR25; ML-0020, agreed on the
 * mock-up).
 */
export function IntoCategorySheet({
  dish,
  menuName,
  categories,
  onPick,
  onClose,
}: {
  /** The dish to put in; no dish, no sheet. */
  dish: StaffDish | null;
  menuName: string;
  categories: StaffMenuCategory[];
  onPick: (dish: StaffDish, category: StaffMenuCategory) => void;
  onClose: () => void;
}) {
  const translate = useTranslations('editing.outside');
  const translateMenu = useTranslations('menu');
  return (
    <PanelSheet
      open={dish !== null}
      onOpenChange={(open) => !open && onClose()}
      title={translate('intoCategoryTitle')}
      description={translate('intoCategoryDescription', {
        dish: dish?.name ?? '',
        menu: menuName,
      })}
      closeLabel={translate('cancel')}
    >
      <div className="grid gap-2">
        {categories.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {translate('noCategoriesHere')}
          </p>
        )}
        {categories.map((category) => (
          <ChoiceRow
            key={category.id}
            title={category.name}
            // The dishes a guest sees, as "Order of categories" counts them.
            note={translateMenu('dishCount', {
              count: category.dishes.filter(
                (menuDish) => menuDish.hiddenFromGuestsBecause.length === 0,
              ).length,
            })}
            onClick={() => dish && onPick(dish, category)}
          />
        ))}
      </div>
    </PanelSheet>
  );
}
