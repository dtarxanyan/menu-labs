import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/**
 * Another sign-up took the same slug between the check and the write; it is not retried
 * (SPEC-0001, §11).
 */
export class RestaurantAddressTakenError extends ApiError {
  constructor() {
    super(HttpStatus.CONFLICT, 'restaurantAddressTaken');
  }
}
