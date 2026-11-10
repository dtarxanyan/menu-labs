import { createHash, randomBytes } from 'node:crypto';

const secretLengthBytes = 32;

/** SHA-256, in hex: the secret is random and long, so a slow hash adds nothing. */
export function hashSecretToken(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

/**
 * A new secret — 32 random bytes in base64url, safe in an address and a cookie — and the
 * hash that is stored in its place: one-time codes and session tokens alike (ADR-0017,
 * ADR-0019).
 */
export function createSecretToken(): { secret: string; secretHash: string } {
  const secret = randomBytes(secretLengthBytes).toString('base64url');
  return { secret, secretHash: hashSecretToken(secret) };
}
