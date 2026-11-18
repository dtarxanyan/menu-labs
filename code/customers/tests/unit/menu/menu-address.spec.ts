import { menuAddress } from '@/menu/menu-address';

describe('menuAddress', () => {
  it("is the menu's path on the restaurant's own address", () => {
    expect(menuAddress('main')).toBe('/menu/main');
  });
});
