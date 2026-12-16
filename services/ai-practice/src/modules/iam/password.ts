import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_PREFIX = 'scrypt$';
const KEY_LENGTH = 64;

export function hashPassword(plainPassword: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plainPassword, salt, KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function verifyPassword(plainPassword: string, storedHash: string): boolean {
  if (!storedHash) return false;

  if (storedHash.startsWith(SCRYPT_PREFIX)) {
    const parts = storedHash.split('$');
    const salt = parts[1];
    const hashHex = parts[2];
    if (!salt || !hashHex) return false;

    const derived = scryptSync(plainPassword, salt, KEY_LENGTH);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  }

  // 兼容 V1.0 eb_user.pwd 的 MD5 哈希（仅用于登录兼容并在通过后自动升级为 scrypt）
  const md5 = createHash('md5').update(plainPassword).digest('hex');
  const a = Buffer.from(md5, 'utf8');
  const b = Buffer.from(storedHash.toLowerCase(), 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function needsRehash(storedHash: string): boolean {
  return !storedHash.startsWith(SCRYPT_PREFIX);
}
