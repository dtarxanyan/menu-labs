import { createHash } from 'node:crypto';
import {
  createOneTimeCode,
  hashOneTimeCode,
} from '../../../src/auth/one-time-code';

describe('createOneTimeCode', () => {
  it('makes a code of 32 random bytes in base64url — 43 characters safe in an address', () => {
    const { code } = createOneTimeCode();

    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(code, 'base64url')).toHaveLength(32);
  });

  it('gives the SHA-256 of the code, in hex, as the hash to store', () => {
    const { code, codeHash } = createOneTimeCode();

    expect(codeHash).toBe(createHash('sha256').update(code).digest('hex'));
    expect(hashOneTimeCode(code)).toBe(codeHash);
  });

  it('makes a different code every time', () => {
    const codes = new Set(
      Array.from({ length: 100 }, () => createOneTimeCode().code),
    );

    expect(codes.size).toBe(100);
  });
});
