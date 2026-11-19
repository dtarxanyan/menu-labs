import type { GuestMenuData, GuestMenusData } from '@menu-labs/shared/api';
import { loadMenuPage } from '@/menu/load-menu-page';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';

const variants = {
  menuList: 'standard',
  header: 'standard',
  dishList: 'standard',
  dish: 'standard',
  image: 'standard',
} as const;
const menu: GuestMenuData = {
  restaurant: { name: 'Demo Restaurant', currency: 'AMD' },
  menu: { slug: 'main', name: 'Основное меню', description: null },
  categories: [],
  imageProportions: {
    dish: { width: 16, height: 10 },
    category: { width: 21, height: 9 },
  },
  componentVariants: variants,
};
const menus: GuestMenusData = {
  restaurant: { name: 'Demo Restaurant' },
  menus: [
    { slug: 'main', name: 'Основное меню' },
    { slug: 'bar', name: 'Бар' },
  ],
  componentVariants: variants,
};

describe('loadMenuPage', () => {
  it("asks for the menu by its slug, with the restaurant's menus beside it", async () => {
    const { apiClient, public: guestApi } = fakeApiClient();
    guestApi.menus.find.mockResolvedValue(succeeded(menu));
    guestApi.menus.list.mockResolvedValue(succeeded(menus));

    await expect(loadMenuPage(apiClient, 'main')).resolves.toEqual({
      menu,
      menus: menus.menus,
    });
    expect(guestApi.menus.find).toHaveBeenCalledWith('main');
  });

  // AC2, AC3 — an unknown, unpublished or deleted menu, or an unpublished restaurant
  it('gives nothing when the menu answers 404', async () => {
    const { apiClient, public: guestApi } = fakeApiClient();
    guestApi.menus.find.mockResolvedValue(failed(404));
    guestApi.menus.list.mockResolvedValue(failed(404));

    await expect(loadMenuPage(apiClient, 'bar')).resolves.toBeNull();
  });

  it.each([
    ['the menu answers 500', failed(500), succeeded(menus)],
    ['the menus answer 500', succeeded(menu), failed(500)],
    [
      'nothing answers',
      { outcome: 'networkFailure' as const },
      succeeded(menus),
    ],
  ])(
    'fails when %s, for the error page',
    async (_case, menuAnswer, menusAnswer) => {
      const { apiClient, public: guestApi } = fakeApiClient();
      guestApi.menus.find.mockResolvedValue(menuAnswer);
      guestApi.menus.list.mockResolvedValue(menusAnswer);

      await expect(loadMenuPage(apiClient, 'main')).rejects.toThrow(
        'The menu page could not be read',
      );
    },
  );
});
