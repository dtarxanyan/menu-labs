/** The languages the pages speak (SPEC-0001, FR17). */
export const languages = ['hy', 'en', 'ru'] as const;

export type Language = (typeof languages)[number];

/** A first visit is in Armenian, whatever the browser asks for (SPEC-0001, FR17). */
export const defaultLanguage: Language = 'hy';

/** The cookie the chosen language is remembered in. */
export const languageCookieName = 'language';

/** The longest browsers keep a cookie — the same reason as the sign-in cookies. */
export const languageCookieLifetimeSeconds = 400 * 24 * 60 * 60;

/** The cookie's value when it names a language we speak; anything else is Armenian. */
export function languageFromCookie(cookieValue: string | undefined): Language {
  return languages.find((language) => language === cookieValue) ?? defaultLanguage;
}
