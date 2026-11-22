import {
  menuViewFromCookie,
  menuViewInBrowser,
  rememberMenuView,
} from '@/menu/menu-view-cookie';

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

describe('the choice in the browser', () => {
  afterEach(() => {
    document.cookie = 'menuView=; Max-Age=0; Path=/';
  });

  it('is photos while nothing was chosen', () => {
    expect(menuViewInBrowser()).toBe('photos');
  });

  it('reads back the choice kept, among other cookies', () => {
    document.cookie = 'language=ru; Path=/';
    rememberMenuView('list');

    expect(menuViewInBrowser()).toBe('list');
    expect(document.cookie).toContain('menuView=list');
  });
});
