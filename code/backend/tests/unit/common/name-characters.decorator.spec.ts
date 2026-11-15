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
