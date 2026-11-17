import { staffMenuCategoriesApi } from '../../../../src/api/staff/menu-categories-api.js';

const menuId = '01900000-0000-7000-8000-000000000001';
const categoryId = '01900000-0000-7000-8000-000000000002';
const placePath = `/staff/menus/${menuId}/categories/${categoryId}`;

describe('the staff’s endpoints of a category’s place in a menu', () => {
  const send = vi.fn();
  const menuCategories = staffMenuCategoriesApi(send);

  afterEach(() => {
    send.mockReset();
  });

  it.each([
    ['add', () => menuCategories.add(menuId, categoryId), ['PUT', placePath]],
    [
      'remove',
      () => menuCategories.remove(menuId, categoryId),
      ['DELETE', placePath],
    ],
    [
      'move',
      () => menuCategories.move(menuId, categoryId, { sortOrder: 2 }),
      ['PUT', `${placePath}/sort-order`, { sortOrder: 2 }],
    ],
    [
      'show',
      () => menuCategories.show(menuId, categoryId),
      ['POST', `${placePath}/show`],
    ],
    [
      'hide',
      () => menuCategories.hide(menuId, categoryId),
      ['POST', `${placePath}/hide`],
    ],
    [
      'setTimeWindow',
      () =>
        menuCategories.setTimeWindow(menuId, categoryId, {
          startsAt: '07:00',
          endsAt: '11:00',
        }),
      [
        'PUT',
        `${placePath}/time-window`,
        { startsAt: '07:00', endsAt: '11:00' },
      ],
    ],
    [
      'clearTimeWindow',
      () => menuCategories.clearTimeWindow(menuId, categoryId),
      ['DELETE', `${placePath}/time-window`],
    ],
  ])('%s', (_name, callEndpoint, expectedCall) => {
    callEndpoint();

    expect(send).toHaveBeenCalledWith(...expectedCall);
  });
});
