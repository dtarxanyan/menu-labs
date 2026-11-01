import { scryptSync } from 'node:crypto';
import { hashPassword } from '../../../src/auth/password';

describe('hashPassword', () => {
  it('stores the scrypt parameters, the salt and the hash in one string', async () => {
    const stored = await hashPassword('correct horse battery staple');
    const [scheme, cost, blockSize, parallelization, salt, hash] =
      stored.split('$');

    expect([scheme, cost, blockSize, parallelization]).toEqual([
      'scrypt',
      '32768',
      '8',
      '3',
    ]);
    expect(Buffer.from(salt, 'base64')).toHaveLength(16);
    expect(Buffer.from(hash, 'base64')).toHaveLength(64);
  });

  it('is the scrypt of the password with the stored salt and parameters', async () => {
    const stored = await hashPassword('correct horse battery staple');
    const [, cost, blockSize, parallelization, salt, hash] = stored.split('$');

    const recomputed = scryptSync(
      'correct horse battery staple',
      Buffer.from(salt, 'base64'),
      64,
      {
        N: Number(cost),
        r: Number(blockSize),
        p: Number(parallelization),
        maxmem: 64 * 1024 * 1024,
      },
    );

    expect(recomputed.toString('base64')).toBe(hash);
  });

  it('uses a new salt every time, so one password never hashes the same twice', async () => {
    const first = await hashPassword('same password');
    const second = await hashPassword('same password');

    expect(first.split('$')[4]).not.toBe(second.split('$')[4]);
    expect(first).not.toBe(second);
  });
});
