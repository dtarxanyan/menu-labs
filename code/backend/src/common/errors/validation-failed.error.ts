import { HttpStatus } from '@nestjs/common';
import { ApiError } from './api-error';

/** A request that failed its DTO's checks; `fields` names each failing field. */
export class ValidationFailedError extends ApiError {
  constructor(fields: Record<string, string[]>) {
    super(HttpStatus.BAD_REQUEST, 'validationFailed', fields);
  }
}
