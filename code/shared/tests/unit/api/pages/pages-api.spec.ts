import { pagesApi } from '../../../../src/api/pages/pages-api.js';

describe('the pages endpoints', () => {
  const send = vi.fn();
  const pages = pagesApi(send);

  // AC3 — the admin finds its sign-in address here
  it('getLinks calls its endpoint', async () => {
    await pages.getLinks();

    expect(send).toHaveBeenCalledWith('GET', '/pages/links');
  });
});
