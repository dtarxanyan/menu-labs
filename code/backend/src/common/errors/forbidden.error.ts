import { HttpStatus } from '@nestjs/common';
import { ApiError } from './api-error';

/** Signed in, but with no access here (ADR-0017). */
export class ForbiddenError extends ApiError {
  constructor() {
    super(HttpStatus.FORBIDDEN, 'forbidden');
  }
}
