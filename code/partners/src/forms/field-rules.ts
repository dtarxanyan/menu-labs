// The API's limits (SPEC-0001, FR2), checked in the browser too; the API stays the
// authority, so when one changes there it changes here (react-dev.md, Forms).
export const maximumRestaurantNameLength = 120;
export const minimumPasswordLength = 8;
export const maximumPasswordLength = 128;

// The characters of a restaurant's name (SPEC-0001, FR2) — the API's `hasNameCharacters`.
const armenianLetter = /^[\u0531-\u0556\u0561-\u0587]$/u; // Ա–Ֆ, ա–և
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

// Every letter gives Latin letters to the slug but the soft sign, which gives nothing.
function givesSlug(character: string): boolean {
  return isLetterOrDigit(character) && !/^[ьЬ]$/u.test(character);
}

/**
 * Only the characters a name may have, and at least one letter or digit that gives a
 * slug. An empty name passes, for `required` to say so.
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
  | 'invalidEmail'
  | 'tooShort'
  | 'tooLong'
  | 'doesNotMatch'
  | 'invalidCharacters';

/** The text for each code, in the page's language. */
export type FieldErrorText = (code: FieldErrorCode) => string;
