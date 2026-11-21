import { hasNameCharacters } from '@/forms/field-rules';

describe('hasNameCharacters', () => {
  it.each([['Бургер 1/2'], ['Сок 100%'], ['Խաչապուրի'], ['Café']])(
    'lets a dish or a category be named %s (FR7)',
    (name) => {
      expect(hasNameCharacters(name, { forCategoryOrDish: true })).toBe(true);
    },
  );

  it('keeps the signs of a dish out of a menu’s name', () => {
    expect(hasNameCharacters('Бар 1/2', { forCategoryOrDish: false })).toBe(
      false,
    );
  });

  it.each([['🍔'], ['Бар!!!'.replace(/[а-я]/gi, '')], ['ь']])(
    'refuses %s: no letter or digit, or a sign no name may have',
    (name) => {
      expect(hasNameCharacters(name, { forCategoryOrDish: true })).toBe(false);
    },
  );

  it('leaves an empty name to "required"', () => {
    expect(hasNameCharacters('', { forCategoryOrDish: true })).toBe(true);
  });
});
