import type {
  ApiErrorBody,
  ApiErrorCode,
  FieldErrors,
} from '@menu-labs/shared/api';

/**
 * Every error body (nest-dev.md, Error Handling). `message` and the codes in `fields` are
 * `camelCase` codes, never human text: the apps turn them into the person's language.
 */
export class ErrorResponse implements ApiErrorBody {
  constructor(
    readonly statusCode: number,
    readonly message?: ApiErrorCode,
    readonly fields?: FieldErrors,
  ) {}
}
