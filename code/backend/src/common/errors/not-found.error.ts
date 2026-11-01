import { HttpStatus } from '@nestjs/common';
import { ApiError } from './api-error';

export class NotFoundError extends ApiError {
  constructor() {
    super(HttpStatus.NOT_FOUND, 'notFound');
  }
}
