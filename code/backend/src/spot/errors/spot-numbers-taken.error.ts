import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/**
 * Another request took a number — or, by a chance of about one in a million, a code — of
 * the tables being made, between reading the highest number and writing; nothing was
 * made, and the person tries again (ML-0027 planning).
 */
export class SpotNumbersTakenError extends ApiError {
  constructor() {
    super(HttpStatus.CONFLICT, 'spotNumbersTaken');
  }
}
