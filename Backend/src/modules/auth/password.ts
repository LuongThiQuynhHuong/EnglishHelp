import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

import {
  PASSWORD_SALT_BYTES,
  SCRYPT_BLOCK_SIZE,
  SCRYPT_COST,
  SCRYPT_KEY_BYTES,
  SCRYPT_PARALLELISM,
} from '../../config/constants.js';

/**
 * Password hashing with Node's built-in scrypt (no extra dependency).
 *
 * Stored format: `scrypt$N$r$p$<salt base64>$<hash base64>`. The cost parameters travel with
 * each hash, so raising them later does not invalidate existing passwords.
 */

const FORMAT_PREFIX = 'scrypt';
const FIELD_SEPARATOR = '$';

/** `crypto.scrypt` with a Promise result (typed; `util.promisify` loses the options overload). */
function deriveKey(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, key) => {
      if (error === null) resolve(key);
      else reject(error);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(PASSWORD_SALT_BYTES);
  const key = await deriveKey(password, salt, SCRYPT_KEY_BYTES, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELISM,
  });
  return [
    FORMAT_PREFIX,
    SCRYPT_COST,
    SCRYPT_BLOCK_SIZE,
    SCRYPT_PARALLELISM,
    salt.toString('base64'),
    key.toString('base64'),
  ].join(FIELD_SEPARATOR);
}

/** Constant-time comparison. A malformed stored hash simply does not match. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [prefix, cost, blockSize, parallelism, saltText, keyText, ...extra] =
    stored.split(FIELD_SEPARATOR);
  if (
    prefix !== FORMAT_PREFIX ||
    cost === undefined ||
    blockSize === undefined ||
    parallelism === undefined ||
    saltText === undefined ||
    keyText === undefined ||
    extra.length > 0
  ) {
    return false;
  }

  const N = Number(cost);
  const r = Number(blockSize);
  const p = Number(parallelism);
  const salt = Buffer.from(saltText, 'base64');
  const expected = Buffer.from(keyText, 'base64');
  if (![N, r, p].every(Number.isInteger) || expected.length === 0) return false;

  let actual: Buffer;
  try {
    actual = await deriveKey(password, salt, expected.length, { N, r, p });
  } catch {
    // Parameters scrypt refuses (for example a corrupted cost): not a match.
    return false;
  }
  return timingSafeEqual(actual, expected);
}
