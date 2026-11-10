import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/**
 * The value of one cookie the request carries, or undefined. `cookie-parser`, applied in
 * `AppModule`, reads them. A cookie is not form input, so it is not a DTO (nest-dev.md,
 * Controllers).
 */
export const RequestCookie = createParamDecorator(
  (cookieName: string, context: ExecutionContext): string | undefined => {
    const cookies: unknown = context
      .switchToHttp()
      .getRequest<Request>().cookies;
    if (typeof cookies !== 'object' || cookies === null) {
      return undefined;
    }
    const value: unknown = (cookies as Record<string, unknown>)[cookieName];
    return typeof value === 'string' ? value : undefined;
  },
);
