import { textsByLanguage } from '../../support/render-with-texts';

/** Every text of a nested texts file, with the path of keys that leads to it. */
function allTexts(
  texts: Record<string, unknown>,
  path: string[] = [],
): [string, string][] {
  return Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[[...path, key].join('.'), value] as [string, string]]
      : allTexts(value as Record<string, unknown>, [...path, key]),
  );
}

const languages = ['hy', 'en', 'ru'] as const;

describe("the landing page's texts", () => {
  // AC8 — dashes read as machine-written (developer, 2026-11-22)
  it.each(languages)('hold no dash in %s', (language) => {
    const withDash = allTexts(textsByLanguage[language].landing).filter(
      ([, text]) => /[—–]/.test(text),
    );

    expect(withDash).toEqual([]);
  });

  // AC1 — the page is whole in every language
  it('have the same texts in every language', () => {
    const keysIn = (language: (typeof languages)[number]) =>
      allTexts(textsByLanguage[language].landing)
        .map(([key]) => key)
        .sort();

    expect(keysIn('en')).toEqual(keysIn('hy'));
    expect(keysIn('ru')).toEqual(keysIn('hy'));
  });
});
