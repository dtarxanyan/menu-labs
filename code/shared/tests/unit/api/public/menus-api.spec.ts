import { publicMenusApi } from '../../../../src/api/public/menus-api.js';

describe('the guest’s menu endpoints', () => {
  const send = vi.fn();
  const menus = publicMenusApi(send);

  it('list calls its endpoint', async () => {
    await menus.list();

    expect(send).toHaveBeenCalledWith('GET', '/public/menus');
  });
});
