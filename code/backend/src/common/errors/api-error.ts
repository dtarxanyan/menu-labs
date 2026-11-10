import type { ApiErrorCode, FieldErrors } from '@menu-labs/shared/api';
import { HttpException } from '@nestjs/common';
import { ErrorResponse } from '../dto/error-response';

/** The base of every error our code throws; `ApiErrorFilter` sends its body as it is. */
export abstract class ApiError extends HttpException {
  constructor(statusCode: number, code: ApiErrorCode, fields?: FieldErrors) {
    super(new ErrorResponse(statusCode, code, fields), statusCode);
  }

  override getResponse(): ErrorResponse {
    return super.getResponse() as ErrorResponse;
  }
}
