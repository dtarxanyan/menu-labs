import { createSecretToken, hashSecretToken } from './secret-token';

/** The hash a code is stored and looked up by. */
export function hashOneTimeCode(code: string): string {
  return hashSecretToken(code);
}

/** A new code and the hash that is stored in its place (ADR-0017). */
export function createOneTimeCode(): { code: string; codeHash: string } {
  const { secret, secretHash } = createSecretToken();
  return { code: secret, codeHash: secretHash };
}
