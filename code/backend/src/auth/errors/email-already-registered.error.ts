import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/** The email already belongs to an identity somewhere on the platform (SPEC-0001, FR3). */
export class EmailAlreadyRegisteredError extends ApiError {
  constructor() {
    super(HttpStatus.CONFLICT, 'emailAlreadyRegistered');
  }
}
