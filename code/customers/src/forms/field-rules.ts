// The API's limits (SPEC-0002, FR7), checked in the browser too; the API stays the
// authority, so when one changes there it changes here (react-dev.md, Forms).
export const maximumNameLength = 120;
export const maximumDescriptionLength = 500;
export const maximumPrice = 10_000_000;

// A photo the image service takes (ADR-0024): checked in the browser before it is sent,
// as the API never sees the file.
export const maximumPhotoBytes = 10 * 1024 * 1024;
export const photoTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
];

// The characters of a name (SPEC-0002, FR7) — the API's `hasNameCharacters`.
const armenianLetter = /^[Ա-Ֆա-և]$/u; // Ա–Ֆ, ա–և
const russianLetter = /^[а-яёА-ЯЁ]$/u;
const digit = /^[0-9]$/;
// prettier-ignore
const allowedSigns = new Set([
  ' ', '&', "'", '-', '.', ',', '(', ')', '«', '»', '“', '”', '"', '’', '–',
]);
// Signs a dish's or a category's name may need — "Бургер 1/2", "Сок 100%" (FR7).
// prettier-ignore
const categoryAndDishSigns = new Set(['/', '%', '№', '+', '#', ':', '!', '?']);

/** Which names a check is for: a menu's, or a category's or a dish's. */
export type NameRule = { forCategoryOrDish: boolean };

// A Latin letter, accented or not: a–z under its marks (é, ü, ñ).
function isLatinLetter(character: string): boolean {
  return /^[a-zA-Z]+$/.test(character.normalize('NFKD').replace(/\p{M}/gu, ''));
}

function isLetterOrDigit(character: string): boolean {
  return (
    armenianLetter.test(character) ||
    russianLetter.test(character) ||
    digit.test(character) ||
    isLatinLetter(character)
  );
}

/**
 * Only the characters a name of its kind may have, and at least one letter or digit —
 * the soft and hard signs alone do not count, as they give the API's slug nothing. An
 * empty name passes, for `required` to say so.
 */
export function hasNameCharacters(name: string, nameRule: NameRule): boolean {
  // Composed first: a browser may send `é` as `e` and a separate accent.
  const characters = Array.from(name.normalize('NFC'));
  return (
    name === '' ||
    (characters.every(
      (character) =>
        isLetterOrDigit(character) ||
        allowedSigns.has(character) ||
        (nameRule.forCategoryOrDish && categoryAndDishSigns.has(character)),
    ) &&
      characters.some(
        (character) =>
          isLetterOrDigit(character) && !/^[ьъЬЪ]$/u.test(character),
      ))
  );
}

/** The codes the browser's checks fail with — the same as the API's. */
export type FieldErrorCode =
  | 'required'
  | 'tooLong'
  | 'invalidCharacters'
  | 'isInt'
  | 'min'
  | 'max'
  | 'sameAsStart';

/** The text for each code, in the page's language. */
export type FieldErrorText = (code: FieldErrorCode) => string;
