import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { ApiErrorCode } from '@menu-labs/shared/api';
import { HttpAdapterHost } from '@nestjs/core';
import { ErrorResponse } from './dto/error-response';
import { ApiError } from './errors/api-error';

// For Nest's own exceptions, which our code never throws but Nest does — an unknown
// route is its NotFoundException.
const codesByStatus: Partial<Record<number, ApiErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'badRequest',
  [HttpStatus.UNAUTHORIZED]: 'unauthorized',
  [HttpStatus.FORBIDDEN]: 'forbidden',
  [HttpStatus.NOT_FOUND]: 'notFound',
  [HttpStatus.CONFLICT]: 'conflict',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'payloadTooLarge',
  [HttpStatus.TOO_MANY_REQUESTS]: 'tooManyRequests',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'internalError',
};

// Express's own middleware — the body parser refusing a body too large — throws errors
// that are not Nest's but carry their status, and `expose` when they are the caller's
// fault and safe to answer.
function exposedClientErrorStatus(exception: unknown): number | null {
  if (typeof exception !== 'object' || exception === null) {
    return null;
  }
  const { expose, status } = exception as {
    expose?: unknown;
    status?: unknown;
  };
  return expose === true &&
    typeof status === 'number' &&
    status >= 400 &&
    status < 500
    ? status
    : null;
}

/** Writes every error in one shape (nest-dev.md, Error Handling). */
@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiErrorFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = this.toErrorResponse(exception);
    this.httpAdapterHost.httpAdapter.reply(
      host.switchToHttp().getResponse(),
      body,
      body.statusCode,
    );
  }

  private toErrorResponse(exception: unknown): ErrorResponse {
    if (exception instanceof ApiError) {
      return exception.getResponse();
    }
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      return new ErrorResponse(statusCode, codesByStatus[statusCode]);
    }
    const clientErrorStatus = exposedClientErrorStatus(exception);
    if (clientErrorStatus !== null) {
      return new ErrorResponse(
        clientErrorStatus,
        codesByStatus[clientErrorStatus],
      );
    }
    // An error nobody expected: its text may name tables or values, so it goes to the
    // log and never into the answer.
    this.logger.error(exception);
    return new ErrorResponse(
      HttpStatus.INTERNAL_SERVER_ERROR,
      codesByStatus[HttpStatus.INTERNAL_SERVER_ERROR],
    );
  }
}
