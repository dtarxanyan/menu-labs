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
