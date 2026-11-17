// A query string is text: `true` and `false` become booleans, anything else stays as it
// is and fails `@IsBoolean()`.
const booleanWords: Record<string, boolean> = { true: true, false: false };

/** For `@Transform` on a query parameter that is a yes or no, such as `?inMenu=false`. */
export const queryBoolean = ({ value }: { value: unknown }) =>
  booleanWords[value as string] ?? value;
