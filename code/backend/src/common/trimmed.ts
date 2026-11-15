/**
 * For `@Transform`: a text without the spaces at either end, so a value of only spaces
 * counts as empty (SPEC-0001, FR2; SPEC-0002, FR7). Anything else is left for its checks.
 */
export const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
