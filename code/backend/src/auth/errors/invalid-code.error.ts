import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/**
 * A one-time code that cannot sign anyone in here — unknown, used, expired, another
 * restaurant's, or its session over. One answer for all (SPEC-0001, FR10).
 */
export class InvalidCodeError extends ApiError {
  constructor() {
    super(HttpStatus.UNAUTHORIZED, 'invalidCode');
  }
}
