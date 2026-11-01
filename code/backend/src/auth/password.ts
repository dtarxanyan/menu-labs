import { randomBytes, scrypt } from 'node:crypto';

// OWASP's lower-memory scrypt setting (ML-0006 planning): about 32 MB per hash, so many
// sign-ins at once fit a small container. Constants, not settings — they must not differ
// between environments; each hash carries its own, so they can be raised later.
const cost = 2 ** 15;
const blockSize = 8;
const parallelization = 3;
const saltLength = 16;
const keyLength = 64;
// scrypt needs 128 × cost × blockSize bytes — exactly Node's default limit, which refuses
// it; twice that leaves room.
const maximumMemory = 2 * 128 * cost * blockSize;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      keyLength,
      { N: cost, r: blockSize, p: parallelization, maxmem: maximumMemory },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

/**
 * The password's scrypt hash with a fresh salt, as one string with its parameters:
 * `scrypt$32768$8$3$<salt>$<hash>`, salt and hash in base64.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(saltLength);
  const key = await deriveKey(password, salt);
  return [
    'scrypt',
    cost,
    blockSize,
    parallelization,
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}
