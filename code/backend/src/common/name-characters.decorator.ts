import { registerDecorator, type ValidationOptions } from 'class-validator';
import { transliterate } from './transliteration';

// The characters of a restaurant's and a menu's name (SPEC-0001 FR2, SPEC-0002 FR7) —
// each one gives Latin letters for the slug, or is dropped from it as a hyphen. A
// category's or a dish's name, which makes no slug, may also have `categoryAndDishSigns`.
const armenianLetter = /^[Ա-Ֆա-և]$/u; // Ա–Ֆ, ա–և
const russianLetter = /^[а-яёА-ЯЁ]$/u;
const digit = /^[0-9]$/;
// prettier-ignore
const allowedSigns = new Set([
  ' ', '&', "'", '-', '.', ',', '(', ')', '«', '»', '“', '”', '"', '’', '–',
]);

// Signs a dish's or a category's name may need — "Бургер 1/2", "Сок 100%" (SPEC-0002, FR7).
// prettier-ignore
const categoryAndDishSigns = new Set(['/', '%', '№', '+', '#', ':', '!', '?']);

/** Which names a check is for: a restaurant's or a menu's, or a category's or a dish's. */
export type NameRule = { forCategoryOrDish?: boolean };

// A Latin letter, accented or not: a–z under its marks (é, ü, ñ). ß, ø, æ have none, so
// they would vanish from the slug (ML-0015 planning).
function isLatinLetter(character: string): boolean {
  return /^[a-zA-Z]+$/.test(character.normalize('NFKD').replace(/\p{M}/gu, ''));
}

function isNameCharacter(character: string, nameRule: NameRule): boolean {
  return (
    (nameRule.forCategoryOrDish === true &&
      categoryAndDishSigns.has(character)) ||
    armenianLetter.test(character) ||
    russianLetter.test(character) ||
    digit.test(character) ||
    allowedSigns.has(character) ||
    isLatinLetter(character)
  );
}

/**
 * Whether a name has only the characters a name may have, and at least one letter or
 * digit that gives a slug — so a soft sign `ь` alone does not count (ML-0015 planning).
 */
export function hasNameCharacters(
  name: string,
  nameRule: NameRule = {},
): boolean {
  // Composed first: a browser may send `é` as `e` and a separate accent.
  const characters = Array.from(name.normalize('NFC'));
  return (
    characters.every((character) => isNameCharacter(character, nameRule)) &&
    /[a-z0-9]/.test(transliterate(name))
  );
}

/**
 * The name has only the characters of `hasNameCharacters` for `nameRule`, else the code
 * `invalidCharacters`. An empty value is left to `@IsNotEmpty()`, so it gets only
 * `required`.
 */
export function NameCharacters(
  nameRule: NameRule = {},
  validationOptions?: ValidationOptions,
) {
  return (dto: object, propertyName: string): void => {
    registerDecorator({
      name: 'invalidCharacters',
      target: dto.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value) {
          return (
            typeof value !== 'string' ||
            value === '' ||
            hasNameCharacters(value, nameRule)
          );
        },
      },
    });
  };
}
