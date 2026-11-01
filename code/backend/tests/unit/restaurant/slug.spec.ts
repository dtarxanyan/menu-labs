import {
  reservedSlugs,
  slugBase,
  slugCandidate,
} from '../../../src/restaurant/slug';
import { transliterate } from '../../../src/restaurant/transliteration';

describe('transliterate', () => {
  it.each([
    [
      'Russian, by ICAO Doc 9303',
      'Щука Жёлтая Йога Юла Яблоко',
      'shchuka zheltaia ioga iula iabloko',
    ],
    ['Russian signs: ъ as "ie", ь dropped', 'Подъезд Соль', 'podieezd sol'],
    ['Armenian, by BGN/PCGN', 'Արարատ', 'ararat'],
    ['Armenian ու as "u"', 'Սուրճ', 'surch'],
    ['Armenian և as "ev"', 'Երևան', 'yerevan'],
    ['Armenian ե at the start of a word as "ye"', 'Եղեգ', 'yegheg'],
    ['Armenian ո at the start of a word as "vo"', 'Ոսկի', 'voski'],
    ['Armenian ու at the start of a word as "u"', 'Ուրախ', 'urakh'],
    [
      'accented Latin letters without their accents',
      'Café Crème',
      'cafe creme',
    ],
  ])('writes %s', (_case, text, latin) => {
    expect(transliterate(text)).toBe(latin);
  });

  it('keeps what it has no rule for, for the slug rules to drop', () => {
    expect(transliterate('🍔 & Co.')).toBe('🍔 & co.');
  });
});

describe('slugBase', () => {
  // AC4
  it.each([
    ['Burger House', 'burger-house'],
    ['Ресторан Арарат', 'restoran-ararat'],
    ['Արարատ', 'ararat'],
    ['🍔🍔', 'restaurant'],
    ['Admin', 'admin'],
  ])('makes %s into %s', (name, slug) => {
    expect(slugBase(name)).toBe(slug);
  });

  it('turns every run of non-letters into one hyphen and trims the ends', () => {
    expect(slugBase('  --Pizza!!  &  Pasta--  ')).toBe('pizza-pasta');
  });

  // AC4
  it('cuts a long name to at most 63 characters, at a word boundary', () => {
    const name = `${'word '.repeat(12)}lastword`; // 68 characters as a slug
    const slug = slugBase(name);

    expect(slug.length).toBeLessThanOrEqual(63);
    expect(slug).toBe(`${'word-'.repeat(11)}word`);
  });

  it('keeps a slug of exactly 63 characters whole', () => {
    const name = `${'a'.repeat(31)} ${'b'.repeat(31)}`;

    expect(slugBase(name)).toBe(`${'a'.repeat(31)}-${'b'.repeat(31)}`);
  });

  it('cuts a single word longer than 63 characters where the limit falls', () => {
    expect(slugBase('x'.repeat(70))).toBe('x'.repeat(63));
  });
});

describe('slugCandidate', () => {
  it('tries the base itself first, then adds a number', () => {
    expect(slugCandidate('burger-house', 1)).toBe('burger-house');
    expect(slugCandidate('burger-house', 2)).toBe('burger-house-2');
    expect(slugCandidate('burger-house', 13)).toBe('burger-house-13');
  });

  it('shortens the base so the number is kept within 63 characters', () => {
    const base = `${'a'.repeat(31)}-${'b'.repeat(31)}`;

    expect(slugCandidate(base, 2)).toBe(`${'a'.repeat(31)}-2`);
    expect(slugCandidate('x'.repeat(63), 2)).toBe(`${'x'.repeat(61)}-2`);
  });

  it('never makes a reserved slug out of a number', () => {
    expect([...reservedSlugs].every((slug) => !/-\d+$/.test(slug))).toBe(true);
  });
});
