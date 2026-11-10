import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/**
 * Every failed sign-in — an unknown email, a wrong password, no company-level role here —
 * gets this same answer, so none reveals which it was (SPEC-0001, FR8).
 */
export class WrongEmailOrPasswordError extends ApiError {
  constructor() {
    super(HttpStatus.UNAUTHORIZED, 'wrongEmailOrPassword');
  }
}
