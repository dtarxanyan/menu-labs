import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CookieOptions,
  ResponseCookies,
} from '../common/response-cookies.decorator';

/** The partner domain's cookie: the SSO session (ADR-0019). */
export const ssoTokenCookieName = 'ssoToken';
/** A restaurant's cookies (ADR-0017). */
export const accessTokenCookieName = 'accessToken';
export const refreshTokenCookieName = 'refreshToken';

const secondsPerDay = 24 * 60 * 60;
/**
 * The longest browsers keep a cookie. The SSO and refresh cookies are only pointers:
 * whether their session lives is decided in the database on every use, so a long
 * cookie never keeps anyone signed in by itself — it only spares a password while the
 * session slides on another domain (ML-0007 planning).
 */
export const longestCookieLifetimeSeconds = 400 * secondsPerDay;

// Sent only to the API, never readable by the page, and sent along when another site
// links here — the jump from a restaurant to the SSO endpoint is such a link (ADR-0019).
const cookiePath = '/api';

/** Sets the sign-in cookies, with the attributes every one of them shares. */
@Injectable()
export class SessionCookies {
  private readonly secureCookies: boolean;
  private readonly accessTokenLifetimeSeconds: number;

  constructor(configService: ConfigService) {
    this.secureCookies =
      configService.getOrThrow<string>('SECURE_COOKIES') === 'true';
    this.accessTokenLifetimeSeconds = Number(
      configService.getOrThrow<string>('ACCESS_TOKEN_LIFETIME_SECONDS'),
    );
  }

  /** On the partner's domain, after sign-up, sign-in or a visit to the SSO endpoint. */
  setSsoToken(responseCookies: ResponseCookies, ssoToken: string): void {
    responseCookies.set(
      ssoTokenCookieName,
      ssoToken,
      this.options(longestCookieLifetimeSeconds),
    );
  }

  /** On a restaurant's address, after a code is exchanged. */
  setRestaurantTokens(
    responseCookies: ResponseCookies,
    restaurantTokens: { accessToken: string; refreshToken: string },
  ): void {
    responseCookies.set(
      accessTokenCookieName,
      restaurantTokens.accessToken,
      this.options(this.accessTokenLifetimeSeconds),
    );
    responseCookies.set(
      refreshTokenCookieName,
      restaurantTokens.refreshToken,
      this.options(longestCookieLifetimeSeconds),
    );
  }

  /** The options of a sign-in cookie that lives `maxAgeSeconds`. */
  options(maxAgeSeconds: number): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      path: cookiePath,
      secure: this.secureCookies,
      maxAgeSeconds,
    };
  }
}
