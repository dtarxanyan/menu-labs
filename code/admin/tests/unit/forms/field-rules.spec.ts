import { hasNameCharacters } from '@/forms/field-rules';

// The same cases as the API's own test of the rule, so the two copies cannot drift apart
// unnoticed (react-dev.md, Forms).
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
    ['nothing, left to required', ''],
  ])('accepts %s', (_case, name) => {
    expect(hasNameCharacters(name)).toBe(true);
  });

  it.each([
    ['emoji', '🍔🍔'],
    ['signs only', '!!!'],
    ['an exclamation mark', 'Бар!'],
    ['a soft sign alone, which gives no slug', 'ь'],
    ['a hard sign alone, which gives no slug', 'ъ'],
    ['a Latin letter with no a–z under it', 'Straße'],
    ['a tab', 'Bar\tLounge'],
    ['a line break', 'Bar\nLounge'],
    ['another alphabet', 'Ქართული'],
  ])('refuses %s', (_case, name) => {
    expect(hasNameCharacters(name)).toBe(false);
  });
});
