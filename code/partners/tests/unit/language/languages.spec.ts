import { languageFromCookie } from '@/language/languages';

describe('languageFromCookie', () => {
  // AC4 — a first visit is in Armenian
  it('is Armenian when there is no cookie', () => {
    expect(languageFromCookie(undefined)).toBe('hy');
  });

  // AC4 — the chosen language stays on the next visit
  it.each([['hy'], ['en'], ['ru']])('keeps %s', (language) => {
    expect(languageFromCookie(language)).toBe(language);
  });

  it.each([['de'], ['EN'], [''], ['en; Path=/']])(
    'is Armenian for a value it does not speak: %s',
    (cookieValue) => {
      expect(languageFromCookie(cookieValue)).toBe('hy');
    },
  );
});
