import { requestLanguageOf } from '../../../src/common/request-language.decorator';

describe('requestLanguageOf', () => {
  it.each([
    ['a regional tag, by its primary language', 'en-US,en;q=0.9', 'en'],
    ['the first supported tag', 'fr, ru', 'ru'],
    ['a tag in capitals', 'RU', 'ru'],
    ['the tags in the order written', 'hy, en;q=0.9, ru;q=0.8', 'hy'],
  ])('reads %s', (_case, acceptLanguage, language) => {
    expect(requestLanguageOf(acceptLanguage)).toBe(language);
  });

  it.each([
    ['no supported tag', 'fr'],
    ['any language', '*'],
    ['an empty header', ''],
    ['no header', undefined],
  ])('gives none for %s', (_case, acceptLanguage) => {
    expect(requestLanguageOf(acceptLanguage)).toBeUndefined();
  });
});
