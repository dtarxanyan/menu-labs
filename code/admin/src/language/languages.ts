// The same rules as `partners`' (react-dev.md, Translations). Copied, not shared:
// constants and helpers cannot live in `code/shared/`.

/** The languages the admin speaks (SPEC-0001, FR17). */
export const languages = ['hy', 'en', 'ru'] as const;

export type Language = (typeof languages)[number];

/** A first visit is in Armenian, whatever the browser asks for (SPEC-0001, FR17). */
export const defaultLanguage: Language = 'hy';

/** The cookie the chosen language is remembered in — this host's own. */
export const languageCookieName = 'language';

/**
 * 400 days, the longest browsers keep a cookie: the choice should outlast any gap
 * between visits.
 */
export const languageCookieLifetimeSeconds = 400 * 24 * 60 * 60;

/** The cookie's value when it names a language we speak; anything else is Armenian. */
export function languageFromCookie(cookieValue: string | undefined): Language {
  return (
    languages.find((language) => language === cookieValue) ?? defaultLanguage
  );
}

/** The remembered language, read from the page's cookies (`document.cookie`). */
export function languageFromCookies(cookies: string): Language {
  const languageCookie = cookies
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${languageCookieName}=`));
  return languageFromCookie(
    languageCookie?.slice(languageCookieName.length + 1),
  );
}

/** Remembers the chosen language in this host's cookie. */
export function rememberLanguage(language: Language): void {
  // Written by the page, so not HttpOnly; it holds nothing secret.
  document.cookie = `${languageCookieName}=${language}; Path=/; Max-Age=${languageCookieLifetimeSeconds}; SameSite=Lax`;
}
