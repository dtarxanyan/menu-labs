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

  /** On a restaurant's address, after a code is exchanged or the tokens refreshed. */
  setRestaurantTokens(
    responseCookies: ResponseCookies,
    restaurantTokens: { accessToken: string; refreshToken: string },
  ): void {
    this.setAccessToken(responseCookies, restaurantTokens.accessToken);
    responseCookies.set(
      refreshTokenCookieName,
      restaurantTokens.refreshToken,
      this.options(longestCookieLifetimeSeconds),
    );
  }

  /**
   * Only the access cookie — a request that came a moment after another replaced the
   * refresh token keeps the refresh cookie that one set (SPEC-0001, FR12).
   */
  setAccessToken(responseCookies: ResponseCookies, accessToken: string): void {
    responseCookies.set(
      accessTokenCookieName,
      accessToken,
      this.options(this.accessTokenLifetimeSeconds),
    );
  }

  /** Both of a restaurant's cookies, gone — signed out, or a sign-in that ended. */
  clearRestaurantTokens(responseCookies: ResponseCookies): void {
    responseCookies.clear(accessTokenCookieName, this.attributes());
    responseCookies.clear(refreshTokenCookieName, this.attributes());
  }

  /** The options of a sign-in cookie that lives `maxAgeSeconds`. */
  options(maxAgeSeconds: number): CookieOptions {
    return { ...this.attributes(), maxAgeSeconds };
  }

  // A cookie is cleared with the attributes it was set with, or the browser keeps it.
  private attributes(): Omit<CookieOptions, 'maxAgeSeconds'> {
    return {
      httpOnly: true,
      sameSite: 'lax',
      path: cookiePath,
      secure: this.secureCookies,
    };
  }
}
