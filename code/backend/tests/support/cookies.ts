import type { Response } from 'supertest';

/** The `Set-Cookie` line a response sent for `cookieName`, or undefined. */
export function setCookieLine(
  response: Response,
  cookieName: string,
): string | undefined {
  const setCookies = (response.headers['set-cookie'] ?? []) as unknown as
    string[] | string;
  return (Array.isArray(setCookies) ? setCookies : [setCookies]).find(
    (cookie) => cookie.startsWith(`${cookieName}=`),
  );
}

/** The value a response set for `cookieName`, or undefined. */
export function setCookieValue(
  response: Response,
  cookieName: string,
): string | undefined {
  return setCookieLine(response, cookieName)
    ?.split(';')[0]
    .slice(cookieName.length + 1);
}
