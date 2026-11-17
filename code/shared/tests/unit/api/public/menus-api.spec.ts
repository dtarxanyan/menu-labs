import { publicMenusApi } from '../../../../src/api/public/menus-api.js';

describe('the guest’s menu endpoints', () => {
  const send = vi.fn();
  const menus = publicMenusApi(send);

  it('list calls its endpoint', async () => {
    await menus.list();

    expect(send).toHaveBeenCalledWith('GET', '/public/menus');
  });

  it('find asks for one menu by its slug, made safe for the address', async () => {
    await menus.find('bar');
    await menus.find('a&b');

    expect(send).toHaveBeenCalledWith('GET', '/public/menus?slug=bar');
    expect(send).toHaveBeenCalledWith('GET', '/public/menus?slug=a%26b');
  });
});
