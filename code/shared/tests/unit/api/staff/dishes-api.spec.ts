import { staffDishesApi } from '../../../../src/api/staff/dishes-api.js';

const dishId = '01900000-0000-7000-8000-000000000001';
const categoryId = '01900000-0000-7000-8000-000000000002';

describe('the staff’s dish endpoints', () => {
  const send = vi.fn();
  const dishes = staffDishesApi(send);

  afterEach(() => {
    send.mockReset();
  });

  it.each([
    ['list', () => dishes.list(), ['GET', '/staff/dishes']],
    [
      'list, only those in no category',
      () => dishes.list({ inCategory: false }),
      ['GET', '/staff/dishes?inCategory=false'],
    ],
    [
      'listDeleted',
      () => dishes.listDeleted(),
      ['GET', '/staff/dishes/deleted'],
    ],
    [
      'getTexts',
      () => dishes.getTexts(dishId),
      ['GET', `/staff/dishes/${dishId}/texts`],
    ],
    [
      'create',
      () => dishes.create({ name: 'Խորոված', price: 2500, categoryId }),
      ['POST', '/staff/dishes', { name: 'Խորոված', price: 2500, categoryId }],
    ],
    [
      'saveTexts',
      () => dishes.saveTexts(dishId, 'en', { name: 'Barbecue' }),
      ['PUT', `/staff/dishes/${dishId}/texts/en`, { name: 'Barbecue' }],
    ],
    [
      'removeTexts',
      () => dishes.removeTexts(dishId, 'ru'),
      ['DELETE', `/staff/dishes/${dishId}/texts/ru`],
    ],
    [
      'setPrice',
      () => dishes.setPrice(dishId, { price: 3000 }),
      ['PUT', `/staff/dishes/${dishId}/price`, { price: 3000 }],
    ],
    [
      'show',
      () => dishes.show(dishId),
      ['POST', `/staff/dishes/${dishId}/show`],
    ],
    [
      'hide',
      () => dishes.hide(dishId),
      ['POST', `/staff/dishes/${dishId}/hide`],
    ],
    [
      'setImage',
      () => dishes.setImage(dishId, { imageId: dishId }),
      ['PUT', `/staff/dishes/${dishId}/image`, { imageId: dishId }],
    ],
    [
      'delete',
      () => dishes.delete(dishId),
      ['DELETE', `/staff/dishes/${dishId}`],
    ],
    [
      'restore',
      () => dishes.restore(dishId),
      ['POST', `/staff/dishes/${dishId}/restore`],
    ],
  ])('%s', (_name, callEndpoint, expectedCall) => {
    callEndpoint();

    expect(send).toHaveBeenCalledWith(...expectedCall);
  });
});
