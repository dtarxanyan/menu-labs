import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';

/**
 * The area still has live tables: they are moved first (`move-spots`), then the area is
 * deleted — the two steps of SPEC-0003, FR3 (ML-0027 planning).
 */
export class AreaHasSpotsError extends ApiError {
  constructor() {
    super(HttpStatus.CONFLICT, 'areaHasSpots');
  }
}
