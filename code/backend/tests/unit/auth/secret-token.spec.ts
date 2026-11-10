import { createHash } from 'node:crypto';
import {
  createSecretToken,
  hashSecretToken,
} from '../../../src/auth/secret-token';

describe('createSecretToken', () => {
  it('makes 32 random bytes in base64url, and their SHA-256 in hex to store', () => {
    const { secret, secretHash } = createSecretToken();

    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(secret, 'base64url')).toHaveLength(32);
    expect(secretHash).toBe(createHash('sha256').update(secret).digest('hex'));
    expect(hashSecretToken(secret)).toBe(secretHash);
  });

  it('makes a different secret every time', () => {
    const secrets = new Set(
      Array.from({ length: 100 }, () => createSecretToken().secret),
    );

    expect(secrets.size).toBe(100);
  });
});
