import type { OrderFieldLabels } from '@menu-labs/shared/ui/editing/order-field';
import type { SortableListLabels } from '@menu-labs/shared/ui/editing/sortable-list';
import { useTranslations } from 'next-intl';

/** The words of the place field and of dragging, in the page's language. */
export function useOrderLabels(): {
  field: OrderFieldLabels;
  list: SortableListLabels;
} {
  const translate = useTranslations('editing.order');
  return {
    field: {
      place: translate('place'),
      outOf: (count) => translate('outOf', { count }),
      up: translate('up'),
      down: translate('down'),
      placeholder: translate('placeholder'),
      wholeNumber: translate('wholeNumber'),
    },
    list: {
      grip: translate('grip'),
      instructions: translate('instructions'),
      pickedUp: (place) => translate('pickedUp', { place }),
      movedTo: (place) => translate('movedTo', { place }),
      droppedAt: (place) => translate('droppedAt', { place }),
      cancelled: translate('cancelled'),
    },
  };
}
