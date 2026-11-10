import { scryptSync } from 'node:crypto';
import {
  hashPassword,
  throwawayPasswordHash,
  verifyPassword,
} from '../../../src/auth/password';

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

describe('verifyPassword', () => {
  it('matches the password a hash was made from, and no other', async () => {
    const stored = await hashPassword('correct horse');

    await expect(verifyPassword('correct horse', stored)).resolves.toBe(true);
    await expect(verifyPassword('correct horsE', stored)).resolves.toBe(false);
  });

  it('checks with the parameters stored in the hash, not the current ones', async () => {
    const [, , , , salt] = (await hashPassword('x')).split('$');
    const lighterKey = scryptSync(
      'older one',
      Buffer.from(salt, 'base64'),
      32,
      {
        N: 1024,
        r: 8,
        p: 1,
      },
    );
    const olderHash = `scrypt$1024$8$1$${salt}$${lighterKey.toString('base64')}`;

    await expect(verifyPassword('older one', olderHash)).resolves.toBe(true);
  });

  it('never matches the throwaway hash used for an unknown email', async () => {
    await expect(verifyPassword('', throwawayPasswordHash)).resolves.toBe(
      false,
    );
    await expect(
      verifyPassword('correct horse', throwawayPasswordHash),
    ).resolves.toBe(false);
  });

  it.each([
    ['another scheme', 'bcrypt$32768$8$3$c2FsdA==$aGFzaA=='],
    ['parameters that are not whole numbers', 'scrypt$x$8$3$c2FsdA==$aGFzaA=='],
    ['a missing hash', 'scrypt$32768$8$3$c2FsdA=='],
    ['an empty string', ''],
  ])('refuses a hash with %s', async (_case, storedHash) => {
    await expect(verifyPassword('anything', storedHash)).resolves.toBe(false);
  });
});
