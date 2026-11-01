/**
 * Every error body (nest-dev.md, Error Handling). `message` and the codes in `fields` are
 * `camelCase` codes, never human text: the apps turn them into the person's language.
 */
export class ErrorResponse {
  constructor(
    readonly statusCode: number,
    readonly message?: string,
    readonly fields?: Record<string, string[]>,
  ) {}
}
