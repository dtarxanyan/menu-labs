import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Response } from 'express';

const millisecondsPerSecond = 1000;

/** How a cookie is set. No `Domain`, ever: every cookie stays on the host that set it. */
export type CookieOptions = {
  httpOnly: boolean;
  sameSite: 'lax' | 'strict';
  path: string;
  secure: boolean;
  maxAgeSeconds: number;
};

/** What a handler may do to the response's cookies — and nothing else of the response. */
export interface ResponseCookies {
  set(cookieName: string, value: string, options: CookieOptions): void;
  clear(
    cookieName: string,
    options: Omit<CookieOptions, 'maxAgeSeconds'>,
  ): void;
}

function toExpressOptions(options: Omit<CookieOptions, 'maxAgeSeconds'>) {
  return {
    httpOnly: options.httpOnly,
    sameSite: options.sameSite,
    path: options.path,
    secure: options.secure,
  };
}

/**
 * Sets and clears cookies on the response, so a handler never holds Express's response
 * itself (nest-dev.md, Controllers).
 */
export const ResponseCookies = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ResponseCookies => {
    const response = context.switchToHttp().getResponse<Response>();
    return {
      set(cookieName, value, options) {
        response.cookie(cookieName, value, {
          ...toExpressOptions(options),
          maxAge: options.maxAgeSeconds * millisecondsPerSecond,
        });
      },
      clear(cookieName, options) {
        response.clearCookie(cookieName, toExpressOptions(options));
      },
    };
  },
);
