// The API's limits, checked in the browser too; the API stays the authority, so when one
// changes there it changes here (react-dev.md, Forms). Copied from `partners`: constants
// and helpers cannot live in `code/shared/`.

/** An area's name (SPEC-0003, FR1) — the API's `@MaxLength(120)`. */
export const maximumAreaNameLength = 120;

/** Tables made at once (SPEC-0003, FR6) — the API's `@Min(1)`, `@Max(100)`. */
export const fewestSpots = 1;
export const mostSpots = 100;

// The characters of an area's name — the API's `@NameCharacters()`, as for a
// restaurant's and a menu's name.
const armenianLetter = /^[Ա-Ֆա-և]$/u; // Ա–Ֆ, ա–և
const russianLetter = /^[а-яёА-ЯЁ]$/u;
const digit = /^[0-9]$/;
// prettier-ignore
const allowedSigns = new Set([
  ' ', '&', "'", '-', '.', ',', '(', ')', '«', '»', '“', '”', '"', '’', '–',
]);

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

// Every letter gives Latin letters to the API's slug check but the soft and hard signs.
function givesSlug(character: string): boolean {
  return isLetterOrDigit(character) && !/^[ьЬъЪ]$/u.test(character);
}

/**
 * Only the characters a name may have, and at least one letter or digit. An empty name
 * passes, for `required` to say so.
 */
export function hasNameCharacters(name: string): boolean {
  // Composed first: a browser may send `é` as `e` and a separate accent.
  const characters = Array.from(name.normalize('NFC'));
  return (
    name === '' ||
    (characters.every(
      (character) => isLetterOrDigit(character) || allowedSigns.has(character),
    ) &&
      characters.some(givesSlug))
  );
}

/** The codes the browser's checks fail with — the same as the API's. */
export type FieldErrorCode =
  | 'required'
  | 'tooLong'
  | 'invalidCharacters'
  | 'isInt'
  | 'min'
  | 'max';

/** The text for each code, in the page's language. */
export type FieldErrorText = (code: FieldErrorCode) => string;
