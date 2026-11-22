import { allowedEdits, type MenuEdits } from '@/editing/edits';

const everyMenuEdit: Required<MenuEdits> = {
  hideDish: vi.fn(),
  showDish: vi.fn(),
  editDish: vi.fn(),
  addDish: vi.fn(),
  hideCategory: vi.fn(),
  showCategory: vi.fn(),
  editCategory: vi.fn(),
  addCategory: vi.fn(),
  editMenu: vi.fn(),
  publishMenu: vi.fn(),
  moveDish: vi.fn(),
  moveCategory: vi.fn(),
  takeOutDish: vi.fn(),
  takeOutCategory: vi.fn(),
  putCategoryIntoMenu: vi.fn(),
  putDishIntoCategory: vi.fn(),
  pickDish: vi.fn(),
  pickCategory: vi.fn(),
};

const ownersActions = new Set([
  'staffDish.hide',
  'staffDish.show',
  'staffDish.saveTexts',
  'staffDish.create',
  'staffCategory.hide',
  'staffCategory.show',
  'staffCategory.saveTexts',
  'staffCategory.create',
  'staffMenu.saveTexts',
  'staffMenu.publish',
  'staffCategoryDish.move',
  'staffCategoryDish.remove',
  'staffCategoryDish.add',
  'staffMenuCategory.move',
  'staffMenuCategory.remove',
  'staffMenuCategory.add',
]);

describe('allowedEdits', () => {
  // AC2 — the Owner gets every edit
  it('keeps every edit the Owner is allowed', () => {
    expect(
      Object.keys(allowedEdits(everyMenuEdit, ownersActions)).sort(),
    ).toEqual(Object.keys(everyMenuEdit).sort());
  });

  // AC6 — a cook shows and hides a dish, and nothing else
  it('keeps only showing and hiding a dish for a cook', () => {
    const cooksActions = new Set([
      'staffMenu.list',
      'staffDish.show',
      'staffDish.hide',
    ]);

    expect(
      Object.keys(allowedEdits(everyMenuEdit, cooksActions)).sort(),
    ).toEqual(['hideDish', 'showDish']);
  });

  it('leaves out an edit not built yet, whatever is allowed', () => {
    expect(allowedEdits({ hideDish: vi.fn() }, ownersActions)).toEqual({
      hideDish: expect.any(Function),
    });
  });
});
