import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Response } from 'express';

const millisecondsPerSecond = 1000;

/**
 * How a cookie is set. With no `domain` it stays on the host that set it — every cookie
 * but the guest's, which is the partner's, for all its restaurants (ADR-0033; nest-dev.md,
 * Controllers).
 */
export type CookieOptions = {
  httpOnly: boolean;
  sameSite: 'lax' | 'strict';
  path: string;
  secure: boolean;
  maxAgeSeconds: number;
  domain?: string;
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
    domain: options.domain,
  };
}

/**
 * The response's cookies, for code that holds the response itself — the guard, which
 * sets the cookies of a refresh (ML-0008).
 */
export function responseCookiesOf(response: Response): ResponseCookies {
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
}

/**
 * Sets and clears cookies on the response, so a handler never holds Express's response
 * itself (nest-dev.md, Controllers).
 */
export const ResponseCookies = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ResponseCookies =>
    responseCookiesOf(context.switchToHttp().getResponse<Response>()),
);
