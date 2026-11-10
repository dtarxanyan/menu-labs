import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// OWASP's lower-memory scrypt setting (ML-0006 planning): about 32 MB per hash, so many
// sign-ins at once fit a small container. Constants, not settings — they must not differ
// between environments; each hash carries its own, so they can be raised later.
const cost = 2 ** 15;
const blockSize = 8;
const parallelization = 3;
const saltLength = 16;
const keyLength = 64;
const hashScheme = 'scrypt';
const hashSeparator = '$';

// scrypt needs 128 × cost × blockSize bytes — exactly Node's default limit, which refuses
// it; twice that leaves room.
const scryptBytesPerCostAndBlock = 128;
const memoryHeadroom = 2;
function maximumMemory(hashCost: number, hashBlockSize: number): number {
  return memoryHeadroom * scryptBytesPerCostAndBlock * hashCost * hashBlockSize;
}

type ScryptParameters = {
  cost: number;
  blockSize: number;
  parallelization: number;
  keyLength: number;
};

function deriveKey(
  password: string,
  salt: Buffer,
  parameters: ScryptParameters,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      parameters.keyLength,
      {
        N: parameters.cost,
        r: parameters.blockSize,
        p: parameters.parallelization,
        maxmem: maximumMemory(parameters.cost, parameters.blockSize),
      },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

/**
 * The hash of a random password nobody knows. Checking a password against it takes as
 * long as against a real one, so an unknown email answers as slowly as a wrong password
 * and does not reveal that the email is not registered (ML-0007 planning). It never
 * matches anything.
 */
export const throwawayPasswordHash =
  'scrypt$32768$8$3$2krAT724FkIgsjMdqFr/5A==$j27uMTPAHm6ySkh1rE78WDA/U/zBqOpgbJf8sQ0HwuE9DM1tJfobWYd7tOZKStEH1tDfkjOEGafs109DCa8NbQ==';

/**
 * The password's scrypt hash with a fresh salt, as one string with its parameters:
 * `scrypt$32768$8$3$<salt>$<hash>`, salt and hash in base64.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(saltLength);
  const key = await deriveKey(password, salt, {
    cost,
    blockSize,
    parallelization,
    keyLength,
  });
  return [
    hashScheme,
    cost,
    blockSize,
    parallelization,
    salt.toString('base64'),
    key.toString('base64'),
  ].join(hashSeparator);
}

/**
 * Whether `password` is the one `storedHash` was made from — checked with the
 * parameters stored in the hash, so hashes made with older parameters still check, and
 * compared in constant time. A hash in an unknown form never matches.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const [
    scheme,
    storedCost,
    storedBlockSize,
    storedParallelization,
    salt,
    hash,
  ] = storedHash.split(hashSeparator);
  const parameters = [storedCost, storedBlockSize, storedParallelization].map(
    Number,
  );
  if (
    scheme !== hashScheme ||
    !salt ||
    !hash ||
    parameters.some(
      (parameter) => !Number.isInteger(parameter) || parameter < 1,
    )
  ) {
    return false;
  }
  const storedKey = Buffer.from(hash, 'base64');
  if (storedKey.length === 0) {
    return false;
  }
  const key = await deriveKey(password, Buffer.from(salt, 'base64'), {
    cost: parameters[0],
    blockSize: parameters[1],
    parallelization: parameters[2],
    keyLength: storedKey.length,
  });
  return timingSafeEqual(key, storedKey);
}
