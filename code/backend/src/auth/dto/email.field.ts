/**
 * Emails are compared in lower case (SPEC-0001, FR3): a field taking one is trimmed and
 * lower-cased before it is checked.
 */
export const normalizedEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;
