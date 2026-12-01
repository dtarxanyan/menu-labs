import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/** Another area of the restaurant has this name, letter case aside (SPEC-0003, FR1). */
export class AreaNameTakenError extends ApiError {
  constructor() {
    super(HttpStatus.CONFLICT, 'areaNameTaken');
  }
}
