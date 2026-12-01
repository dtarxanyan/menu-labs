import { ConfigService } from '@nestjs/config';
import {
  GuestCookie,
  guestSecretCookieName,
} from '../../../src/auth/guest-cookie';
import { longestCookieLifetimeSeconds } from '../../../src/auth/session-cookies';
import type {
  CookieOptions,
  ResponseCookies,
} from '../../../src/common/response-cookies.decorator';

const guestCookieWith = (secureCookies: string) =>
  new GuestCookie(new ConfigService({ SECURE_COOKIES: secureCookies }));

function recordingCookies() {
  const setCookies: { name: string; value: string; options: CookieOptions }[] =
    [];
  const responseCookies: ResponseCookies = {
    set: (name, value, options) => setCookies.push({ name, value, options }),
    clear: () => undefined,
  };
  return { setCookies, responseCookies };
}

describe('GuestCookie (ML-0028)', () => {
  it.each([
    ['true', true],
    ['false', false],
  ])(
    'sets the guest secret on the partner’s domain, Secure as SECURE_COOKIES=%s says',
    (setting, secure) => {
      const { setCookies, responseCookies } = recordingCookies();

      guestCookieWith(setting).setGuestSecret(
        responseCookies,
        'guest-secret',
        'menulabs.com',
      );

      expect(setCookies).toEqual([
        {
          name: guestSecretCookieName,
          value: 'guest-secret',
          options: {
            httpOnly: true,
            sameSite: 'lax',
            path: '/api',
            secure,
            maxAgeSeconds: longestCookieLifetimeSeconds,
            domain: 'menulabs.com',
          },
        },
      ]);
    },
  );
});
