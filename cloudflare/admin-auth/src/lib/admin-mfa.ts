import { getAdminPasswordPepper, getDb } from '@/db';

const ISSUER = 'Marcomm Portal Admin';
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const encoder = new TextEncoder();

function exactBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}

function toBase64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function fromBase64Url(value: string) {
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

export function encodeBase32(bytes: Uint8Array) {
  let result = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      result += BASE32_ALPHABET[(buffer >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) result += BASE32_ALPHABET[(buffer << (5 - bits)) & 31];
  return result;
}

function decodeBase32(value: string) {
  const normalized = value.toUpperCase().replace(/=+$/, '');
  const result: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const character of normalized) {
    const digit = BASE32_ALPHABET.indexOf(character);
    if (digit < 0) throw new Error('Invalid MFA secret.');
    buffer = (buffer << 5) | digit;
    bits += 5;
    if (bits >= 8) {
      result.push((buffer >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(result);
}

async function encryptionKey() {
  const pepper = getAdminPasswordPepper();
  if (pepper.length < 32)
    throw new Error('ADMIN_PASSWORD_PEPPER must be configured before enabling MFA.');
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pepper),
    'HKDF',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode('marcomm-portal-admin-mfa:v1'),
      info: encoder.encode('totp-secret-encryption'),
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function generateTotpSecret() {
  return encodeBase32(crypto.getRandomValues(new Uint8Array(20)));
}

export async function encryptTotpSecret(secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: exactBuffer(iv) },
      await encryptionKey(),
      exactBuffer(decodeBase32(secret)),
    ),
  );
  return `v1.${toBase64Url(iv)}.${toBase64Url(ciphertext)}`;
}

export async function decryptTotpSecret(encrypted: string) {
  const [version, ivText, ciphertextText, extra] = encrypted.split('.');
  if (version !== 'v1' || !ivText || !ciphertextText || extra)
    throw new Error('Stored MFA secret is invalid.');
  const secret = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: exactBuffer(fromBase64Url(ivText)) },
    await encryptionKey(),
    exactBuffer(fromBase64Url(ciphertextText)),
  );
  return encodeBase32(new Uint8Array(secret));
}

export function totpSetupUri(email: string, secret: string) {
  const label = `${ISSUER}:${email}`;
  const query = new URLSearchParams({
    secret,
    issuer: ISSUER,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${encodeURIComponent(label)}?${query.toString()}`;
}

async function totpAtStep(secret: string, step: number) {
  const key = await crypto.subtle.importKey(
    'raw',
    exactBuffer(decodeBase32(secret)),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const counter = new Uint8Array(8);
  let remaining = step;
  for (let index = 7; index >= 0; index -= 1) {
    counter[index] = remaining & 255;
    remaining = Math.floor(remaining / 256);
  }
  const digest = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, exactBuffer(counter)),
  );
  const offset = digest[digest.length - 1] & 15;
  const binary =
    ((digest[offset] & 127) << 24) |
    (digest[offset + 1] << 16) |
    (digest[offset + 2] << 8) |
    digest[offset + 3];
  return String(binary % 1_000_000).padStart(6, '0');
}

function sameCode(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1)
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

export async function verifyTotp(
  secret: string,
  code: string,
  lastAcceptedStep: number,
  now = Date.now(),
) {
  if (!/^\d{6}$/.test(code)) return null;
  const currentStep = Math.floor(now / 30_000);
  for (const step of [currentStep, currentStep - 1, currentStep + 1]) {
    if (step <= lastAcceptedStep) continue;
    if (sameCode(await totpAtStep(secret, step), code)) return step;
  }
  return null;
}

export function normalizeRecoveryCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z2-7]/g, '');
}

export async function hashRecoveryCode(email: string, value: string) {
  const pepper = getAdminPasswordPepper();
  if (pepper.length < 32)
    throw new Error('ADMIN_PASSWORD_PEPPER must be configured before enabling MFA.');
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pepper),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = new Uint8Array(
    await crypto.subtle.sign(
      'HMAC',
      key,
      encoder.encode(`admin-mfa-recovery:v1:${email}:${normalizeRecoveryCode(value)}`),
    ),
  );
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function generateRecoveryCodes(email: string) {
  const codes = Array.from({ length: 10 }, () => {
    const raw = encodeBase32(crypto.getRandomValues(new Uint8Array(10)));
    return raw.match(/.{1,4}/g)?.join('-') || raw;
  });
  const hashes = await Promise.all(
    codes.map((code) => hashRecoveryCode(email, code)),
  );
  return { codes, hashes };
}

export function adminMfaChallengeCookie(token: string, maxAge = 600) {
  return `marcomm_admin_mfa_challenge=${encodeURIComponent(token)}; Max-Age=${maxAge}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}

export async function issueAdminMfaChallenge(
  email: string,
  purpose: 'setup' | 'login',
  authVersion: number,
) {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', encoder.encode(token)),
  );
  const tokenHash = [...digest]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  const now = Date.now();
  const db = getDb();
  await db.batch([
    db.prepare('DELETE FROM admin_mfa_challenges WHERE expires_at<=? OR email=?').bind(now, email),
    db.prepare('INSERT INTO admin_mfa_challenges (token_hash,email,purpose,expires_at,created_at,auth_version) SELECT ?,email,?,?,?,auth_version FROM admins WHERE email=? AND active=1 AND auth_version=?')
      .bind(tokenHash, purpose, now + 10 * 60_000, now, email, authVersion),
  ]);
  return token;
}
