import { staffCategoryDishesApi } from '../../../../src/api/staff/category-dishes-api.js';

const categoryId = '01900000-0000-7000-8000-000000000001';
const dishId = '01900000-0000-7000-8000-000000000002';
const placePath = `/staff/categories/${categoryId}/dishes/${dishId}`;

describe('the staff’s endpoints of a dish’s place in a category', () => {
  const send = vi.fn();
  const categoryDishes = staffCategoryDishesApi(send);

  afterEach(() => {
    send.mockReset();
  });

  it.each([
    ['add', () => categoryDishes.add(categoryId, dishId), ['PUT', placePath]],
    [
      'remove',
      () => categoryDishes.remove(categoryId, dishId),
      ['DELETE', placePath],
    ],
    [
      'move',
      () => categoryDishes.move(categoryId, dishId, { sortOrder: 2 }),
      ['PUT', `${placePath}/sort-order`, { sortOrder: 2 }],
    ],
  ])('%s', (_name, callEndpoint, expectedCall) => {
    callEndpoint();

    expect(send).toHaveBeenCalledWith(...expectedCall);
  });
});
