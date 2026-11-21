import type {
  CategoryHiddenReason,
  DishHiddenReason,
  StaffMenuCategory,
} from '@menu-labs/shared/api';
import type { HiddenReason } from '@menu-labs/shared/ui/editing/hidden-veil';

/** The texts of the marks, translated by the page. */
export type MarkTexts = {
  dishHidden: string;
  categoryHidden: string;
  hiddenInThisMenu: string;
  outsideTimeWindow: (window: { startsAt: string; endsAt: string }) => string;
  empty: string;
};

/** One reason a guest does not see something: the veil's drawing and its words. */
export type Mark = { reason: HiddenReason; text: string };

/** Why a guest does not see a category here, first the one its veil draws (SPEC-0002, FR20). */
export function categoryMarks(
  category: StaffMenuCategory,
  texts: MarkTexts,
): Mark[] {
  // The place's window replaces the category's in this menu (FR10).
  const window = category.place.timeWindow ?? category.timeWindow;
  const markOf: Record<CategoryHiddenReason, Mark> = {
    hidden: { reason: 'hidden', text: texts.categoryHidden },
    hiddenInThisMenu: { reason: 'hidden', text: texts.hiddenInThisMenu },
    outsideTimeWindow: {
      reason: 'outsideTimeWindow',
      text: window ? texts.outsideTimeWindow(window) : texts.categoryHidden,
    },
    empty: { reason: 'empty', text: texts.empty },
  };
  return category.hiddenFromGuestsBecause.map((code) => markOf[code]);
}

/** Why a guest does not see a dish: hidden, the one reason a dish has (FR20). */
export function dishMarks(
  reasons: DishHiddenReason[],
  texts: MarkTexts,
): Mark[] {
  return reasons.map(() => ({ reason: 'hidden', text: texts.dishHidden }));
}
