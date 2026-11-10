import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/** Sign-in for this email is blocked for a while after too many failures (SPEC-0001, FR9). */
export class TooManyAttemptsError extends ApiError {
  constructor() {
    super(HttpStatus.TOO_MANY_REQUESTS, 'tooManyAttempts');
  }
}
