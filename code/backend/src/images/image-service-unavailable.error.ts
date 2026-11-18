import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../common/errors/api-error';

/**
 * The disk images are kept on could not be reached, or answered what it should not
 * (nest-dev.md, Calling outside services). The person may try again.
 */
export class ImageServiceUnavailableError extends ApiError {
  constructor() {
    super(HttpStatus.BAD_GATEWAY, 'imageServiceUnavailable');
  }
}
