import { restaurantApi } from '../../../../src/api/restaurant/restaurant-api.js';

describe('the restaurant endpoints', () => {
  const send = vi.fn();
  const restaurant = restaurantApi(send);

  it('publish calls its endpoint', async () => {
    await restaurant.publish();

    expect(send).toHaveBeenCalledWith('POST', '/restaurant/publish');
  });

  it('unpublish calls its endpoint', async () => {
    await restaurant.unpublish();

    expect(send).toHaveBeenCalledWith('POST', '/restaurant/unpublish');
  });
});
