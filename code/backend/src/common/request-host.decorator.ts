import type { IncomingMessage } from 'node:http';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

const requestHostKey = Symbol('requestHost');

type RequestWithHost = IncomingMessage & { [requestHostKey]?: string };

/** Keeps the normalized address the request was resolved from, for `@RequestHost()`. */
export function rememberRequestHost(
  request: IncomingMessage,
  requestHost: string,
): void {
  (request as RequestWithHost)[requestHostKey] = requestHost;
}

/**
 * The address the request names in its request-host header — lower case, no port — as
 * `RequestContextMiddleware` resolved it (nest-dev.md, Controllers).
 */
export const RequestHost = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const requestHost = context.switchToHttp().getRequest<RequestWithHost>()[
      requestHostKey
    ];
    if (!requestHost) {
      // The middleware runs on every route; reaching here without it is a bug.
      throw new Error(
        'The request host is missing: the middleware did not run',
      );
    }
    return requestHost;
  },
);
