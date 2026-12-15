import { getAdminPasswordPepper, getDb } from '@/db';
export type AdminRole = 'super_admin' | 'admin';
export type Segment = string;
export const ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
export function normalizeEmail(value: unknown) {
  return typeof value === 'string'
    ? value.trim().toLowerCase().slice(0, 254)
    : '';
}
export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
export async function sha256(value: string) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)]
    .map((item) => item.toString(16).padStart(2, '0'))
    .join('');
}
export async function secureSecretMatch(candidate: string, expected: string) {
  const encoder = new TextEncoder();
  const [candidateHash, expectedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(candidate)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const candidateBytes = new Uint8Array(candidateHash);
  const expectedBytes = new Uint8Array(expectedHash);
  if (candidateBytes.length !== expectedBytes.length) return false;
  let difference = 0;
  for (let index = 0; index < candidateBytes.length; index += 1)
    difference |= candidateBytes[index] ^ expectedBytes[index];
  return difference === 0;
}
function bytesToBase64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}
function base64UrlToBytes(value: string) {
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}
function exactBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
export function passwordPolicyError(password: string) {
  if (password.length < 12) return 'Password must contain at least 12 characters.';
  if (password.length > 128) return 'Password must not exceed 128 characters.';
  if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter.';
  if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter.';
  if (!/\d/.test(password)) return 'Password must include a number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include a symbol.';
  return '';
}
// Cloudflare Workers Web Crypto caps each PBKDF2 call at 100,000 iterations.
// Four domain-separated stages retain a 400,000-iteration work factor, then a
// server-side HMAC pepper adds an independent protection layer.
const ADMIN_PASSWORD_ITERATIONS = 100_000;
const ADMIN_PASSWORD_ROUNDS = 4;
async function deriveAdminPassword(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: exactBuffer(salt), iterations },
    key,
    256,
  ));
}
async function deriveAdminPasswordChain(password: string, salt: Uint8Array, rounds: number, iterations: number) {
  let material = new TextEncoder().encode(password);
  for (let round = 0; round < rounds; round += 1) {
    const roundSalt = new Uint8Array(salt.length + 1);
    roundSalt.set(salt);
    roundSalt[salt.length] = round;
    const key = await crypto.subtle.importKey('raw', exactBuffer(material), 'PBKDF2', false, ['deriveBits']);
    material = new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: exactBuffer(roundSalt), iterations },
      key,
      256,
    ));
  }
  return material;
}
async function pepperAdminPassword(derived: Uint8Array, pepper: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pepper),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, exactBuffer(derived)));
}
export async function hashAdminPassword(password: string, suppliedSalt = '', pepper = '') {
  const salt = suppliedSalt ? base64UrlToBytes(suppliedSalt) : crypto.getRandomValues(new Uint8Array(16));
  const derived = await deriveAdminPasswordChain(password, salt, ADMIN_PASSWORD_ROUNDS, ADMIN_PASSWORD_ITERATIONS);
  const protectedHash = pepper ? await pepperAdminPassword(derived, pepper) : derived;
  return {
    hash: `${pepper ? 'pbkdf2-chain-hmac' : 'pbkdf2-chain'}:${ADMIN_PASSWORD_ROUNDS}:${ADMIN_PASSWORD_ITERATIONS}:${bytesToBase64Url(protectedHash)}`,
    salt: bytesToBase64Url(salt),
  };
}
export async function verifyAdminPassword(password: string, expectedHash: string, salt: string, pepper = '') {
  const saltBytes = base64UrlToBytes(salt);
  if (expectedHash.startsWith('pbkdf2-chain:') || expectedHash.startsWith('pbkdf2-chain-hmac:')) {
    const [scheme, roundText, iterationText, expected] = expectedHash.split(':');
    const rounds = Number(roundText);
    const iterations = Number(iterationText);
    if (!Number.isInteger(rounds) || rounds < 3 || rounds > 10 || !Number.isInteger(iterations) || iterations !== 100_000 || !expected)
      return false;
    const derived = await deriveAdminPasswordChain(password, saltBytes, rounds, iterations);
    const protectedHash = scheme === 'pbkdf2-chain-hmac'
      ? (pepper ? await pepperAdminPassword(derived, pepper) : new Uint8Array())
      : derived;
    return secureSecretMatch(bytesToBase64Url(protectedHash), expected);
  }
  if (expectedHash.startsWith('pbkdf2:') || expectedHash.startsWith('pbkdf2-hmac:')) {
    const [scheme, iterationText, expected] = expectedHash.split(':');
    const iterations = Number(iterationText);
    if (!Number.isInteger(iterations) || iterations < 100_000 || !expected) return false;
    const derived = await deriveAdminPassword(password, saltBytes, iterations);
    const protectedHash = scheme === 'pbkdf2-hmac'
      ? (pepper ? await pepperAdminPassword(derived, pepper) : new Uint8Array())
      : derived;
    return secureSecretMatch(bytesToBase64Url(protectedHash), expected);
  }
  if (expectedHash.startsWith('hmac:')) {
    if (!pepper) return false;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${salt}:${password}`));
    return secureSecretMatch(`hmac:${bytesToBase64Url(new Uint8Array(signature))}`, expectedHash);
  }
  const legacy = await deriveAdminPassword(password, saltBytes, 210_000);
  return secureSecretMatch(bytesToBase64Url(legacy), expectedHash);
}
export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}
export function readCookie(request: Request, name: string) {
  const entries=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(`${name}=`));
  if(entries.length!==1)return '';
  const pair = (request.headers.get('cookie') || '')
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  if (!pair) return '';
  try {
    return decodeURIComponent(pair.slice(name.length + 1));
  } catch {
    return '';
  }
}
export function adminSessionCookie(token: string, maxAge = 28_800) {
  return `__Host-marcomm_admin_session=${encodeURIComponent(token)}; Max-Age=${maxAge}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}
export async function requireAdmin(request: Request) {
  let email = '';
  const token = readCookie(request, '__Host-marcomm_admin_session');
  if (token) {
    const tokenHash = await sha256(token);
    const now = Date.now();
    const session = await getDb()
      .prepare('SELECT s.email FROM admin_sessions s JOIN admins a ON a.email=s.email WHERE s.token_hash=? AND s.expires_at>? AND s.created_at>? AND s.mfa_verified_at IS NOT NULL AND a.auth_version=s.auth_version AND a.active=1 AND a.mfa_enabled_at IS NOT NULL')
      .bind(tokenHash, now, now - ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS)
      .first<{ email: string }>();
    email = session?.email || '';
  }
  if (!email) return null;
  return getDb()
    .prepare('SELECT email,role,scope,group_id AS groupId FROM admins WHERE email=? AND active=1 AND mfa_enabled_at IS NOT NULL')
    .bind(email)
    .first<{ email: string; role: AdminRole; scope: Segment | null; groupId: number | null }>();
}
export function requestIp(request: Request) {
  return (request.headers.get('cf-connecting-ip') || 'unknown').slice(0, 80);
}

export async function enforceRateLimit(
  request: Request,
  category: string,
  identifier: string,
  maxAttempts = 5,
  windowMs = 600_000,
  blockMs = 900_000,
) {
  const now = Date.now();
  const key = await sha256(`${category}:${requestIp(request)}:${identifier}`);
  const row = await getDb()
    .prepare(
      `INSERT INTO security_rate_limits
         (limit_key,window_started_at,attempts,blocked_until,updated_at)
       VALUES (?, ?, 1, 0, ?)
       ON CONFLICT(limit_key) DO UPDATE SET
         window_started_at = CASE
           WHEN security_rate_limits.blocked_until > ? THEN security_rate_limits.window_started_at
           WHEN ? - security_rate_limits.window_started_at >= ? THEN ?
           ELSE security_rate_limits.window_started_at
         END,
         attempts = CASE
           WHEN security_rate_limits.blocked_until > ? THEN security_rate_limits.attempts
           WHEN ? - security_rate_limits.window_started_at >= ? THEN 1
           ELSE security_rate_limits.attempts + 1
         END,
         blocked_until = CASE
           WHEN security_rate_limits.blocked_until > ? THEN security_rate_limits.blocked_until
           WHEN ? - security_rate_limits.window_started_at >= ? THEN 0
           WHEN security_rate_limits.attempts + 1 > ? THEN ?
           ELSE 0
         END,
         updated_at = ?
       RETURNING blocked_until AS blockedUntil`,
    )
    .bind(
      key,
      now,
      now,
      now,
      now,
      windowMs,
      now,
      now,
      now,
      windowMs,
      now,
      now,
      windowMs,
      maxAttempts,
      now + blockMs,
      now,
    )
    .first<{ blockedUntil: number }>();
  const blockedUntil = row?.blockedUntil || 0;
  return blockedUntil > now ? Math.ceil((blockedUntil - now) / 1000) : 0;
}

export async function clearRateLimit(request: Request, category: string, identifier: string) {
  const key = await sha256(`${category}:${requestIp(request)}:${identifier}`);
  await getDb().prepare('DELETE FROM security_rate_limits WHERE limit_key=?').bind(key).run();
}
export async function audit(
  actorEmail: string,
  action: string,
  targetType: string,
  targetId = '',
  detail = '',
  eventId: string | null = null,
) {
  await getDb()
    .prepare(
      'INSERT INTO audit_logs (event_id,actor_email,action,target_type,target_id,detail,created_at) VALUES (?,?,?,?,?,?,?)',
    )
    .bind(
      eventId,
      actorEmail,
      action,
      targetType,
      targetId,
      detail.slice(0, 500),
      Date.now(),
    )
    .run();
}
