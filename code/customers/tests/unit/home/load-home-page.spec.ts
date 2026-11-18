import type { GuestMenusData } from '@menu-labs/shared/api';
import { loadHomePage } from '@/home/load-home-page';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';

const home: GuestMenusData = {
  restaurant: { name: 'Demo Restaurant' },
  menus: [{ slug: 'main', name: 'Основное меню' }],
  componentVariants: {
    menuList: 'standard',
    header: 'standard',
    dishList: 'standard',
    dish: 'standard',
    image: 'standard',
  },
};

describe('loadHomePage', () => {
  it("gives the restaurant's home page as the API answers it", async () => {
    const { apiClient, public: guestApi } = fakeApiClient();
    guestApi.menus.list.mockResolvedValue(succeeded(home));

    await expect(loadHomePage(apiClient)).resolves.toBe(home);
  });

  // AC2 — an unknown or unpublished restaurant: the 404 page
  it('gives nothing when the API answers 404', async () => {
    const { apiClient, public: guestApi } = fakeApiClient();
    guestApi.menus.list.mockResolvedValue(failed(404));

    await expect(loadHomePage(apiClient)).resolves.toBeNull();
  });

  it.each([
    ['a 500', failed(500)],
    ['no answer', { outcome: 'networkFailure' as const }],
  ])('fails for %s, for the error page', async (_case, answer) => {
    const { apiClient, public: guestApi } = fakeApiClient();
    guestApi.menus.list.mockResolvedValue(answer);

    await expect(loadHomePage(apiClient)).rejects.toThrow(
      'The home page could not be read',
    );
  });
});
