import type { StaffMenu } from '@menu-labs/shared/api';
import { menuAddress, menuState, scanFallback } from '@/tables/menu-state';

function restaurantMenu(id: string, published: boolean): StaffMenu {
  return {
    id,
    slug: id,
    name: id,
    description: null,
    published,
    sortOrder: 1,
  };
}

const restaurantMenus = [
  restaurantMenu('main', true),
  restaurantMenu('breakfast', false),
];

describe('menuState', () => {
  it('is live for a published menu, unpublished for one that is not', () => {
    expect(
      menuState({ id: 'main', name: 'Main', slug: 'main' }, restaurantMenus),
    ).toBe('live');
    expect(
      menuState(
        { id: 'breakfast', name: 'Breakfast', slug: 'breakfast' },
        restaurantMenus,
      ),
    ).toBe('unpublished');
  });

  it('is deleted for a menu the restaurant’s menus do not have', () => {
    expect(
      menuState(
        { id: 'summer', name: 'Summer', slug: 'summer' },
        restaurantMenus,
      ),
    ).toBe('deleted');
  });
});

describe('scanFallback', () => {
  it('is the area’s menu when it opens', () => {
    expect(
      scanFallback({ id: 'main', name: 'Main', slug: 'main' }, restaurantMenus),
    ).toEqual({ opens: 'menu', menuName: 'Main' });
  });

  it('is the home page when the area has no menu, or one that does not open', () => {
    expect(scanFallback(null, restaurantMenus)).toEqual({ opens: 'home' });
    expect(
      scanFallback(
        { id: 'breakfast', name: 'Breakfast', slug: 'breakfast' },
        restaurantMenus,
      ),
    ).toEqual({ opens: 'home' });
  });
});

describe('menuAddress', () => {
  it('is the menu’s page under the restaurant’s home page', () => {
    expect(menuAddress('http://demo.menulabs.localhost:4300/', 'bar')).toBe(
      'http://demo.menulabs.localhost:4300/menu/bar',
    );
  });
});
