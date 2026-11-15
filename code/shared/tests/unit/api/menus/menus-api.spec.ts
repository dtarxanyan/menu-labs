import { menusApi } from '../../../../src/api/menus/menus-api.js';

const menuId = '01900000-0000-7000-8000-000000000001';

describe('the menu endpoints', () => {
  const send = vi.fn();
  const menus = menusApi(send);

  afterEach(() => {
    send.mockReset();
  });

  it.each([
    ['getGuestMenus', () => menus.getGuestMenus(), ['GET', '/menus']],
    ['getStaffMenus', () => menus.getStaffMenus(), ['GET', '/menus/staff']],
    [
      'getDeletedMenus',
      () => menus.getDeletedMenus(),
      ['GET', '/menus/deleted'],
    ],
    [
      'getTexts',
      () => menus.getTexts(menuId),
      ['GET', `/menus/${menuId}/texts`],
    ],
    [
      'create',
      () => menus.create({ name: 'Բար' }),
      ['POST', '/menus', { name: 'Բար' }],
    ],
    [
      'saveTexts',
      () => menus.saveTexts(menuId, 'en', { name: 'Bar', description: 'Late' }),
      [
        'PUT',
        `/menus/${menuId}/texts/en`,
        { name: 'Bar', description: 'Late' },
      ],
    ],
    [
      'removeTexts',
      () => menus.removeTexts(menuId, 'ru'),
      ['DELETE', `/menus/${menuId}/texts/ru`],
    ],
    [
      'move',
      () => menus.move(menuId, { sortOrder: 2 }),
      ['PUT', `/menus/${menuId}/sort-order`, { sortOrder: 2 }],
    ],
    [
      'publish',
      () => menus.publish(menuId),
      ['POST', `/menus/${menuId}/publish`],
    ],
    [
      'unpublish',
      () => menus.unpublish(menuId),
      ['POST', `/menus/${menuId}/unpublish`],
    ],
    ['delete', () => menus.delete(menuId), ['DELETE', `/menus/${menuId}`]],
    [
      'restore',
      () => menus.restore(menuId),
      ['POST', `/menus/${menuId}/restore`],
    ],
  ])('%s calls its endpoint', async (_name, callIt, expectedCall) => {
    await callIt();

    expect(send).toHaveBeenCalledWith(...expectedCall);
  });
});
