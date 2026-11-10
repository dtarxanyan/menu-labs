import type { IncomingMessage } from 'node:http';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

type RequestWithCookies = IncomingMessage & { cookies?: unknown };

/**
 * The value of one cookie the request carries, or undefined. `cookie-parser`, applied in
 * `AppModule`, has read them. For code that holds the request itself — a guard.
 */
export function readCookie(
  request: IncomingMessage,
  cookieName: string,
): string | undefined {
  const cookies = (request as RequestWithCookies).cookies;
  if (typeof cookies !== 'object' || cookies === null) {
    return undefined;
  }
  const value: unknown = (cookies as Record<string, unknown>)[cookieName];
  return typeof value === 'string' ? value : undefined;
}

/**
 * The value of one cookie the request carries, or undefined, for a handler. A cookie is
 * not form input, so it is not a DTO (nest-dev.md, Controllers).
 */
export const RequestCookie = createParamDecorator(
  (cookieName: string, context: ExecutionContext): string | undefined =>
    readCookie(
      context.switchToHttp().getRequest<IncomingMessage>(),
      cookieName,
    ),
);
