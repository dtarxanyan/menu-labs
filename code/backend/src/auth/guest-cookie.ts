import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ResponseCookies } from '../common/response-cookies.decorator';
import { longestCookieLifetimeSeconds } from './session-cookies';

/**
 * The guest's cookie: a random secret, its hash alone in `guests` (ADR-0033). Not the
 * guest's id — anyone could put another id in it.
 */
export const guestSecretCookieName = 'guestSecret';

// Sent only to the API, never readable by the page; `Lax`, so it goes along with the
// link a QR code is (ML-0028 planning).
const cookiePath = '/api';

/** Sets the guest cookie — the one cookie with a `Domain` (nest-dev.md, Controllers). */
@Injectable()
export class GuestCookie {
  private readonly secureCookies: boolean;

  constructor(configService: ConfigService) {
    this.secureCookies =
      configService.getOrThrow<string>('SECURE_COOKIES') === 'true';
  }

  /**
   * On the partner's domain — as the API resolved it, never as the request names it — so
   * every restaurant of the partner knows the same guest (ADR-0033). Its lifetime is the
   * longest browsers keep: whether the guest lives is decided in the database.
   */
  setGuestSecret(
    responseCookies: ResponseCookies,
    guestSecret: string,
    partnerDomain: string,
  ): void {
    responseCookies.set(guestSecretCookieName, guestSecret, {
      httpOnly: true,
      sameSite: 'lax',
      path: cookiePath,
      secure: this.secureCookies,
      maxAgeSeconds: longestCookieLifetimeSeconds,
      domain: partnerDomain,
    });
  }
}
