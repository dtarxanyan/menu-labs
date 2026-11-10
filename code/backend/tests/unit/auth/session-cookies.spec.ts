import { ConfigService } from '@nestjs/config';
import type {
  CookieOptions,
  ResponseCookies,
} from '../../../src/common/response-cookies.decorator';
import {
  accessTokenCookieName,
  longestCookieLifetimeSeconds,
  refreshTokenCookieName,
  SessionCookies,
  ssoTokenCookieName,
} from '../../../src/auth/session-cookies';

const sessionCookiesWith = (secureCookies: string) =>
  new SessionCookies(
    new ConfigService({
      SECURE_COOKIES: secureCookies,
      ACCESS_TOKEN_LIFETIME_SECONDS: '900',
    }),
  );

function recordingCookies() {
  const setCookies: { name: string; value: string; options: CookieOptions }[] =
    [];
  const responseCookies: ResponseCookies = {
    set: (name, value, options) => setCookies.push({ name, value, options }),
    clear: () => undefined,
  };
  return { setCookies, responseCookies };
}

describe('SessionCookies', () => {
  it('keeps the SSO cookie for the longest a browser allows — 400 days', () => {
    const { setCookies, responseCookies } = recordingCookies();

    sessionCookiesWith('false').setSsoToken(responseCookies, 'sso-token');

    expect(longestCookieLifetimeSeconds).toBe(400 * 24 * 60 * 60);
    expect(setCookies).toEqual([
      {
        name: ssoTokenCookieName,
        value: 'sso-token',
        options: {
          httpOnly: true,
          sameSite: 'lax',
          path: '/api',
          secure: false,
          maxAgeSeconds: longestCookieLifetimeSeconds,
        },
      },
    ]);
  });

  it("sets a restaurant's access cookie for its token's lifetime and the refresh cookie for the longest", () => {
    const { setCookies, responseCookies } = recordingCookies();

    sessionCookiesWith('false').setRestaurantTokens(responseCookies, {
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });

    expect(
      setCookies.map(({ name, value, options }) => [
        name,
        value,
        options.maxAgeSeconds,
      ]),
    ).toEqual([
      [accessTokenCookieName, 'access-token', 900],
      [refreshTokenCookieName, 'refresh-token', longestCookieLifetimeSeconds],
    ]);
  });

  it('marks every cookie Secure only when the setting says so', () => {
    expect(sessionCookiesWith('true').options(1).secure).toBe(true);
    expect(sessionCookiesWith('false').options(1).secure).toBe(false);
  });
});
