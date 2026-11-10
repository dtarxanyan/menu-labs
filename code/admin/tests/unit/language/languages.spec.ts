import {
  languageCookieLifetimeSeconds,
  languageFromCookie,
  languageFromCookies,
  rememberLanguage,
} from '@/language/languages';

describe('languageFromCookie', () => {
  // AC5 — a first visit is in Armenian
  it('is Armenian when there is no cookie', () => {
    expect(languageFromCookie(undefined)).toBe('hy');
  });

  it.each([['de'], ['EN'], ['']])(
    'is Armenian for a value it does not speak: %s',
    (cookieValue) => {
      expect(languageFromCookie(cookieValue)).toBe('hy');
    },
  );
});

describe('languageFromCookies', () => {
  // AC5 — the chosen language stays on the next visit
  it('finds the language among the page’s other cookies', () => {
    expect(languageFromCookies('theme=dark; language=ru; other=1')).toBe('ru');
  });

  it('is Armenian when no language cookie is there', () => {
    expect(languageFromCookies('theme=dark')).toBe('hy');
    expect(languageFromCookies('')).toBe('hy');
  });

  it('does not take a cookie whose name only ends in "language"', () => {
    expect(languageFromCookies('pagelanguage=ru')).toBe('hy');
  });
});

describe('rememberLanguage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // AC5
  it('keeps the choice for 400 days, for the whole host', () => {
    const writtenCookies: string[] = [];
    vi.spyOn(document, 'cookie', 'set').mockImplementation((cookie) => {
      writtenCookies.push(cookie);
    });

    rememberLanguage('en');

    expect(writtenCookies).toEqual([
      `language=en; Path=/; Max-Age=${languageCookieLifetimeSeconds}; SameSite=Lax`,
    ]);
  });
});
