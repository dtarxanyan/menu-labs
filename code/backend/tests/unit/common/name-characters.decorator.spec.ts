import { validate } from 'class-validator';
import {
  hasNameCharacters,
  NameCharacters,
} from '../../../src/common/name-characters.decorator';

describe('hasNameCharacters', () => {
  it.each([
    ['Armenian', 'Արարատ'],
    ['Russian, with quotes', 'Ресторан «Арарат»'],
    ['Latin with an accent', 'Café'],
    ['Latin with an accent sent apart from its letter', 'Café'],
    ['a typographic apostrophe', 'O’Neill’s'],
    ['a dash', 'Bar – Lounge'],
    ['brackets and a digit', 'Burger (2)'],
    ['every allowed sign', `A & ' - . , ( ) « » “ ” " ’ –`],
    ['digits alone', '24'],
  ])('accepts %s', (_case, name) => {
    expect(hasNameCharacters(name)).toBe(true);
  });

  it.each([
    ['emoji', '🍔🍔'],
    ['signs only', '!!!'],
    ['an exclamation mark', 'Бар!'],
    ['a soft sign alone, which gives no slug', 'ь'],
    ['a Latin letter with no a–z under it', 'Straße'],
    ['a tab', 'Bar\tLounge'],
    ['a line break', 'Bar\nLounge'],
    ['another alphabet', 'Ქართული'],
  ])('refuses %s', (_case, name) => {
    expect(hasNameCharacters(name)).toBe(false);
  });
});

class Named {
  @NameCharacters()
  name!: unknown;
}

const errorsFor = (name: unknown) =>
  validate(Object.assign(new Named(), { name }));

describe('NameCharacters', () => {
  it('fails with the code invalidCharacters', async () => {
    const errors = await errorsFor('🍔🍔');

    expect(errors).toHaveLength(1);
    expect(Object.keys(errors[0].constraints ?? {})).toEqual([
      'invalidCharacters',
    ]);
  });

  it.each([
    ['a good name', 'Burger House'],
    ['an empty name, left to required', ''],
    ['a value that is not text, left to its own check', 42],
  ])('passes %s', async (_case, name) => {
    await expect(errorsFor(name)).resolves.toEqual([]);
  });
});

describe('hasNameCharacters, for a category or a dish (SPEC-0002, FR7)', () => {
  const forCategoryOrDish = { forCategoryOrDish: true };

  // AC13 — "Бургер 1/2" and "Сок 100%" are saved
  it.each([
    ['a fraction', 'Бургер 1/2'],
    ['a percent', 'Сок 100%'],
    ['every sign it adds', 'A / % № + # : ! ?'],
    ['what a menu may have too', 'Café «Ararat»'],
  ])('accepts %s', (_case, name) => {
    expect(hasNameCharacters(name, forCategoryOrDish)).toBe(true);
  });

  // AC13 — "🍔" is refused
  it.each([
    ['emoji', '🍔'],
    ['its signs alone, with no letter or digit', '%/!'],
    ['a sign it does not add', 'Burger @ Home'],
  ])('refuses %s', (_case, name) => {
    expect(hasNameCharacters(name, forCategoryOrDish)).toBe(false);
  });

  it("keeps the added signs out of a menu's name", () => {
    expect(hasNameCharacters('Сок 100%')).toBe(false);
  });
});
