import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/**
 * Another menu of the restaurant took the same slug between the check and the write — two
 * created at the same moment; it is not retried (developer's decision, ML-0015).
 */
export class MenuAddressTakenError extends ApiError {
  constructor() {
    super(HttpStatus.CONFLICT, 'menuAddressTaken');
  }
}
