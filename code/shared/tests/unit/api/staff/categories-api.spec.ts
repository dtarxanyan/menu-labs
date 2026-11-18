import { staffCategoriesApi } from '../../../../src/api/staff/categories-api.js';

const categoryId = '01900000-0000-7000-8000-000000000001';

describe('the staff’s category endpoints', () => {
  const send = vi.fn();
  const categories = staffCategoriesApi(send);

  afterEach(() => {
    send.mockReset();
  });

  it.each([
    ['list', () => categories.list(), ['GET', '/staff/categories']],
    [
      'list, only those in no menu',
      () => categories.list({ inMenu: false }),
      ['GET', '/staff/categories?inMenu=false'],
    ],
    [
      'listDeleted',
      () => categories.listDeleted(),
      ['GET', '/staff/categories/deleted'],
    ],
    [
      'getTexts',
      () => categories.getTexts(categoryId),
      ['GET', `/staff/categories/${categoryId}/texts`],
    ],
    [
      'create',
      () => categories.create({ name: 'Աղցաններ', menuId: categoryId }),
      ['POST', '/staff/categories', { name: 'Աղցաններ', menuId: categoryId }],
    ],
    [
      'saveTexts',
      () => categories.saveTexts(categoryId, 'en', { name: 'Salads' }),
      ['PUT', `/staff/categories/${categoryId}/texts/en`, { name: 'Salads' }],
    ],
    [
      'removeTexts',
      () => categories.removeTexts(categoryId, 'ru'),
      ['DELETE', `/staff/categories/${categoryId}/texts/ru`],
    ],
    [
      'show',
      () => categories.show(categoryId),
      ['POST', `/staff/categories/${categoryId}/show`],
    ],
    [
      'hide',
      () => categories.hide(categoryId),
      ['POST', `/staff/categories/${categoryId}/hide`],
    ],
    [
      'setTimeWindow',
      () =>
        categories.setTimeWindow(categoryId, {
          startsAt: '08:00',
          endsAt: '12:00',
        }),
      [
        'PUT',
        `/staff/categories/${categoryId}/time-window`,
        { startsAt: '08:00', endsAt: '12:00' },
      ],
    ],
    [
      'clearTimeWindow',
      () => categories.clearTimeWindow(categoryId),
      ['DELETE', `/staff/categories/${categoryId}/time-window`],
    ],
    [
      'setImage',
      () => categories.setImage(categoryId, { imageId: categoryId }),
      ['PUT', `/staff/categories/${categoryId}/image`, { imageId: categoryId }],
    ],
    [
      'delete',
      () => categories.delete(categoryId),
      ['DELETE', `/staff/categories/${categoryId}`],
    ],
    [
      'restore',
      () => categories.restore(categoryId),
      ['POST', `/staff/categories/${categoryId}/restore`],
    ],
  ])('%s', (_name, callEndpoint, expectedCall) => {
    callEndpoint();

    expect(send).toHaveBeenCalledWith(...expectedCall);
  });
});
