import type { StaffMenuCategory, StaffMenuDish } from '@menu-labs/shared/api';

/**
 * What edit mode can do on a menu's page — each one present only once it is built; a tool
 * shows where its edit is here and its action is allowed (ML-0019 planning).
 */
export type MenuEdits = {
  hideDish?: (dish: StaffMenuDish) => void;
  showDish?: (dish: StaffMenuDish) => void;
  editDish?: (dish: StaffMenuDish) => void;
  addDish?: (category: StaffMenuCategory) => void;
  hideCategory?: (category: StaffMenuCategory) => void;
  showCategory?: (category: StaffMenuCategory) => void;
  editCategory?: (category: StaffMenuCategory) => void;
  addCategory?: () => void;
  editMenu?: () => void;
  publishMenu?: (published: boolean) => void;
};

/** What edit mode can do on the restaurant's home page. */
export type HomeEdits = {
  publishRestaurant?: (published: boolean) => void;
  addMenu?: () => void;
};

/**
 * The action each edit needs (`<controller>.<method>`, ADR-0022): the tool shows only when
 * the person's allowed actions hold it — so a cook, allowed to show and hide a dish,
 * gets that tool and no other, with no rule here about roles.
 */
export const actionOfEdit: Record<keyof MenuEdits | keyof HomeEdits, string> = {
  hideDish: 'staffDish.hide',
  showDish: 'staffDish.show',
  editDish: 'staffDish.saveTexts',
  addDish: 'staffDish.create',
  hideCategory: 'staffCategory.hide',
  showCategory: 'staffCategory.show',
  editCategory: 'staffCategory.saveTexts',
  addCategory: 'staffCategory.create',
  editMenu: 'staffMenu.saveTexts',
  publishMenu: 'staffMenu.publish',
  publishRestaurant: 'staffRestaurant.publish',
  addMenu: 'staffMenu.create',
};

/** The edits that are both built and allowed here; the rest are left out. */
export function allowedEdits<Edits extends MenuEdits | HomeEdits>(
  edits: Edits,
  allowed: ReadonlySet<string>,
): Edits {
  return Object.fromEntries(
    Object.entries(edits).filter(
      ([name, edit]) =>
        edit !== undefined &&
        allowed.has(actionOfEdit[name as keyof typeof actionOfEdit]),
    ),
  ) as Edits;
}
