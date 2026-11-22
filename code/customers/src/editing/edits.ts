import type {
  StaffCategory,
  StaffDish,
  StaffMenuCategory,
  StaffMenuDish,
} from '@menu-labs/shared/api';

/**
 * What edit mode can do on a menu's page — each one present only once it is built; a tool
 * shows where its edit is here and its action is allowed (ML-0019 planning).
 */
export type MenuEdits = {
  hideDish?: (dish: StaffMenuDish) => void;
  showDish?: (dish: StaffMenuDish) => void;
  editDish?: (dish: StaffMenuDish, category: StaffMenuCategory) => void;
  addDish?: (category: StaffMenuCategory) => void;
  hideCategory?: (category: StaffMenuCategory) => void;
  showCategory?: (category: StaffMenuCategory) => void;
  editCategory?: (category: StaffMenuCategory) => void;
  addCategory?: () => void;
  editMenu?: () => void;
  publishMenu?: (published: boolean) => void;
  /** A dish to a new place in this category only (SPEC-0002, FR9, FR23). */
  moveDish?: (categoryId: string, dishId: string, sortOrder: number) => void;
  /** A category to a new place in this menu only (SPEC-0002, FR9, FR23). */
  moveCategory?: (categoryId: string, sortOrder: number) => void;
  /** Out of one category; it stays in its others, or goes to "No category" (FR22, FR25). */
  takeOutDish?: (category: StaffMenuCategory, dish: StaffMenuDish) => void;
  /** Out of this menu; it stays in its others, or goes to "No menu" (FR22, FR25). */
  takeOutCategory?: (category: StaffMenuCategory) => void;
  /** From "No menu" into this menu, last (FR25). */
  putCategoryIntoMenu?: (category: StaffCategory) => void;
  /** From "No category": asks which of this menu's categories, then in, last (FR25). */
  putDishIntoCategory?: (dish: StaffDish) => void;
  /** "+ Dish" offering one already made — it goes in last (FR22). */
  pickDish?: (category: StaffMenuCategory) => void;
  /** "+ Category" offering one already made — it goes in last (FR22). */
  pickCategory?: () => void;
};

/** What edit mode can do on the restaurant's home page. */
export type HomeEdits = {
  publishRestaurant?: (published: boolean) => void;
  addMenu?: () => void;
  moveMenu?: (menuId: string, sortOrder: number) => void;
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
  moveCategory: 'staffMenuCategory.move',
  moveDish: 'staffCategoryDish.move',
  takeOutDish: 'staffCategoryDish.remove',
  takeOutCategory: 'staffMenuCategory.remove',
  putCategoryIntoMenu: 'staffMenuCategory.add',
  putDishIntoCategory: 'staffCategoryDish.add',
  pickDish: 'staffCategoryDish.add',
  pickCategory: 'staffMenuCategory.add',
  publishRestaurant: 'staffRestaurant.publish',
  addMenu: 'staffMenu.create',
  moveMenu: 'staffMenu.move',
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
