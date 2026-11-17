import { staffMenusApi } from '../../../../src/api/staff/menus-api.js';

const menuId = '01900000-0000-7000-8000-000000000001';

describe('the staff’s menu endpoints', () => {
  const send = vi.fn();
  const menus = staffMenusApi(send);

  afterEach(() => {
    send.mockReset();
  });

  it.each([
    ['list', () => menus.list(), ['GET', '/staff/menus']],
    ['find', () => menus.find('bar'), ['GET', '/staff/menus?slug=bar']],
    ['listDeleted', () => menus.listDeleted(), ['GET', '/staff/menus/deleted']],
    [
      'getTexts',
      () => menus.getTexts(menuId),
      ['GET', `/staff/menus/${menuId}/texts`],
    ],
    [
      'create',
      () => menus.create({ name: 'Բար' }),
      ['POST', '/staff/menus', { name: 'Բար' }],
    ],
    [
      'saveTexts',
      () => menus.saveTexts(menuId, 'en', { name: 'Bar', description: 'Late' }),
      [
        'PUT',
        `/staff/menus/${menuId}/texts/en`,
        { name: 'Bar', description: 'Late' },
      ],
    ],
    [
      'removeTexts',
      () => menus.removeTexts(menuId, 'ru'),
      ['DELETE', `/staff/menus/${menuId}/texts/ru`],
    ],
    [
      'move',
      () => menus.move(menuId, { sortOrder: 2 }),
      ['PUT', `/staff/menus/${menuId}/sort-order`, { sortOrder: 2 }],
    ],
    [
      'publish',
      () => menus.publish(menuId),
      ['POST', `/staff/menus/${menuId}/publish`],
    ],
    [
      'unpublish',
      () => menus.unpublish(menuId),
      ['POST', `/staff/menus/${menuId}/unpublish`],
    ],
    [
      'delete',
      () => menus.delete(menuId),
      ['DELETE', `/staff/menus/${menuId}`],
    ],
    [
      'restore',
      () => menus.restore(menuId),
      ['POST', `/staff/menus/${menuId}/restore`],
    ],
  ])('%s calls its endpoint', async (_name, callIt, expectedCall) => {
    await callIt();

    expect(send).toHaveBeenCalledWith(...expectedCall);
  });
});
