import { menuViewFromCookie } from '@/menu/menu-view-cookie';

describe('menuViewFromCookie', () => {
  it('is photos when there is no cookie', () => {
    expect(menuViewFromCookie(undefined)).toBe('photos');
  });

  it('keeps the list the guest chose', () => {
    expect(menuViewFromCookie('list')).toBe('list');
  });

  it.each([['grid'], ['LIST'], ['']])(
    'is photos for a value it does not know: %s',
    (cookieValue) => {
      expect(menuViewFromCookie(cookieValue)).toBe('photos');
    },
  );
});
