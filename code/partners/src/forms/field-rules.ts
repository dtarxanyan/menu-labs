// The API's limits (SPEC-0001, FR2), checked in the browser too; the API stays the
// authority, so when one changes there it changes here (react-dev.md, Forms).
export const maximumRestaurantNameLength = 120;
export const minimumPasswordLength = 8;
export const maximumPasswordLength = 128;

/** The codes the browser's checks fail with — the same as the API's. */
export type FieldErrorCode =
  | 'required'
  | 'invalidEmail'
  | 'tooShort'
  | 'tooLong'
  | 'doesNotMatch';

/** The text for each code, in the page's language. */
export type FieldErrorText = (code: FieldErrorCode) => string;
