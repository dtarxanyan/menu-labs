/** How the guest sees a menu: large photos, or a list (ML-0018 planning). */
export type MenuViewChoice = 'photos' | 'list';

/** The cookie the guest's choice is remembered in, read on the server like the language. */
export const menuViewCookieName = 'menuView';

/** 400 days, as the language: the choice should outlast any gap between visits. */
export const menuViewCookieLifetimeSeconds = 400 * 24 * 60 * 60;

/** The cookie's value when it names a view; anything else is photos. */
export function menuViewFromCookie(
  cookieValue: string | undefined,
): MenuViewChoice {
  return cookieValue === 'list' ? 'list' : 'photos';
}

/**
 * The choice as the browser has it now — for edit mode, which starts in the view the guest
 * page was in (ML-0020 planning).
 */
export function menuViewInBrowser(): MenuViewChoice {
  const cookie = document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${menuViewCookieName}=`));
  return menuViewFromCookie(cookie?.slice(menuViewCookieName.length + 1));
}

/** Keeps a choice for the next visit — the guest page's and edit mode's alike. */
export function rememberMenuView(view: MenuViewChoice): void {
  // Written by the page, so not HttpOnly; it holds nothing secret.
  document.cookie = `${menuViewCookieName}=${view}; Path=/; Max-Age=${menuViewCookieLifetimeSeconds}; SameSite=Lax`;
}
