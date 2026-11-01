import { createHash, randomBytes } from 'node:crypto';

/** SHA-256, in hex: the code is random and long, so a slow hash adds nothing. */
export function hashOneTimeCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

/**
 * A new code — 32 random bytes in base64url, safe in an address — and the hash that is
 * stored in its place (ADR-0017).
 */
export function createOneTimeCode(): { code: string; codeHash: string } {
  const code = randomBytes(32).toString('base64url');
  return { code, codeHash: hashOneTimeCode(code) };
}
