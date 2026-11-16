import { staffRestaurantApi } from '../../../../src/api/staff/restaurant-api.js';

describe('the staff’s restaurant endpoints', () => {
  const send = vi.fn();
  const restaurant = staffRestaurantApi(send);

  it('publish calls its endpoint', async () => {
    await restaurant.publish();

    expect(send).toHaveBeenCalledWith('POST', '/staff/restaurant/publish');
  });

  it('unpublish calls its endpoint', async () => {
    await restaurant.unpublish();

    expect(send).toHaveBeenCalledWith('POST', '/staff/restaurant/unpublish');
  });
});
