import { env } from 'cloudflare:workers';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  type WebAuthnCredential,
} from '@simplewebauthn/server';
import { getDb } from '@/db';
import { decryptTotpSecret, verifyTotp } from '@/lib/admin-mfa';
import { randomToken, readCookie, sha256 } from '@/lib/rsvp-server';

export const ADMIN_WEBAUTHN_COOKIE = 'marcomm_admin_webauthn_challenge';
const CHALLENGE_TTL_MS = 5 * 60_000;
const utf8 = new TextEncoder();

export type WebAuthnPurpose = 'registration' | 'login';
export type StoredWebAuthnChallenge = {
  email: string;
  purpose: WebAuthnPurpose;
  challenge: string;
  authVersion: number;
};

function b64url(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromB64url(value: string) {
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

export function publicKeyToStorage(value: Uint8Array) {
  return b64url(value);
}

export function publicKeyFromStorage(value: string) {
  return fromB64url(value);
}

export function adminWebAuthnCookie(token: string, maxAge = 300) {
  return `${ADMIN_WEBAUTHN_COOKIE}=${encodeURIComponent(token)}; Max-Age=${maxAge}; Path=/api/admin/passkeys; HttpOnly; Secure; SameSite=Strict`;
}

export function clearAdminWebAuthnCookie() {
  return adminWebAuthnCookie('', 0);
}

export function legacyAdminWebAuthnRpId() {
  return (env.ADMIN_WEBAUTHN_RP_ID || '').trim().toLowerCase();
}

export function getAdminWebAuthnConfig(request: Request, requireOrigin = true) {
  const configuredOrigins = (env.ADMIN_WEBAUTHN_ALLOWED_ORIGINS || env.ADMIN_WEBAUTHN_ORIGIN || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!configuredOrigins.length)
    throw new Error('Passkey sign-in is not configured for this environment.');
  const allowedOrigins = new Set<string>();
  for (const value of configuredOrigins) {
    try {
      const configured = new URL(value);
      if (configured.protocol === 'https:' && configured.origin === value)
        allowedOrigins.add(configured.origin);
    } catch {
      // Ignore invalid deployment values. An invalid origin must never become
      // an allowed WebAuthn origin.
    }
  }
  if (!allowedOrigins.size)
    throw new Error('Passkey sign-in has an invalid environment configuration.');
  let actual: URL;
  try {
    actual = new URL(request.url);
  } catch {
    throw new Error('Passkey sign-in has an invalid environment configuration.');
  }
  const origin = actual.origin;
  if (
    actual.protocol !== 'https:' ||
    !allowedOrigins.has(origin) ||
    (requireOrigin && request.headers.get('origin') !== origin)
  )
    throw new Error('Passkey request origin does not match this environment.');
  // Scope each credential to the exact event hostname. The allowlist permits
  // approved event sites while preventing sibling subdomains from sharing a
  // passkey's RP ID.
  return { rpId: actual.hostname.toLowerCase(), origin };
}

export async function listAdminPasskeysForRp(email: string, rpId: string) {
  const legacyRpId = legacyAdminWebAuthnRpId();
  return getDb()
    .prepare(
      `SELECT credential_id AS credentialId,transports
       FROM admin_passkeys
       WHERE email=? AND (rp_id=? OR (rp_id IS NULL AND ?=?))
       ORDER BY created_at`,
    )
    .bind(email, rpId, rpId, legacyRpId)
    .all<{ credentialId: string; transports: string }>();
}

export async function issueAdminWebAuthnChallenge(
  email: string,
  purpose: WebAuthnPurpose,
  challenge: string,
) {
  const token = randomToken();
  const tokenHash = await sha256(token);
  const now = Date.now();
  const db = getDb();
  await db.batch([
    db.prepare('DELETE FROM admin_webauthn_challenges WHERE expires_at<=? OR (email=? AND purpose=?)')
      .bind(now, email, purpose),
    db.prepare('INSERT INTO admin_webauthn_challenges (token_hash,email,purpose,challenge,expires_at,created_at,auth_version) VALUES (?,?,?,?,?,?,COALESCE((SELECT auth_version FROM admins WHERE email=? AND active=1),-1))')
      .bind(tokenHash, email, purpose, challenge, now + CHALLENGE_TTL_MS, now, email),
  ]);
  return token;
}

export async function readAdminWebAuthnChallenge(
  request: Request,
  email: string,
  purpose: WebAuthnPurpose,
) {
  const token = readCookie(request, ADMIN_WEBAUTHN_COOKIE);
  if (!token) return null;
  return getDb()
    .prepare(
      `SELECT c.email,c.purpose,c.challenge,c.auth_version AS authVersion FROM admin_webauthn_challenges c
       JOIN admins a ON a.email=c.email AND a.active=1 AND a.auth_version=c.auth_version
       WHERE c.token_hash=? AND c.email=? AND c.purpose=? AND c.expires_at>?`,
    )
    .bind(await sha256(token), email, purpose, Date.now())
    .first<StoredWebAuthnChallenge>();
}

export async function consumeAdminWebAuthnChallenge(
  request: Request,
  email: string,
  purpose: WebAuthnPurpose,
) {
  const token = readCookie(request, ADMIN_WEBAUTHN_COOKIE);
  if (!token) return false;
  const consumed = await getDb()
    .prepare(
      `DELETE FROM admin_webauthn_challenges
       WHERE token_hash=? AND email=? AND purpose=? AND expires_at>?
       AND EXISTS (SELECT 1 FROM admins a WHERE a.email=admin_webauthn_challenges.email AND a.active=1 AND a.auth_version=admin_webauthn_challenges.auth_version)
       RETURNING token_hash`,
    )
    .bind(await sha256(token), email, purpose, Date.now())
    .first<{ token_hash: string }>();
  return Boolean(consumed);
}

export async function adminWebAuthnUserId(email: string) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    utf8.encode(`marcomm-portal-admin-webauthn:v1:${email}`),
  );
  return new Uint8Array(digest);
}

export async function verifyAdminTotpStepUp(email: string, code: string) {
  const db = getDb();
  const admin = await db
    .prepare(
      `SELECT mfa_secret_encrypted AS secret,mfa_last_step AS lastStep
       FROM admins WHERE email=? AND active=1 AND mfa_enabled_at IS NOT NULL`,
    )
    .bind(email)
    .first<{ secret: string | null; lastStep: number }>();
  if (!admin?.secret) return false;
  let secret: string;
  try {
    secret = await decryptTotpSecret(admin.secret);
  } catch {
    return false;
  }
  const step = await verifyTotp(secret, code, admin.lastStep);
  if (step === null) return false;
  const updated = await db
    .prepare(
      `UPDATE admins SET mfa_last_step=?
       WHERE email=? AND active=1 AND mfa_enabled_at IS NOT NULL
         AND mfa_secret_encrypted=? AND mfa_last_step<?
       RETURNING email`,
    )
    .bind(step, email, admin.secret, step)
    .first<{ email: string }>();
  return Boolean(updated);
}

export async function createAdminPasskeyOptions(
  request: Request,
  email: string,
  existing: Array<{ credentialId: string; transports: string[] }>,
) {
  const { rpId } = getAdminWebAuthnConfig(request);
  const options = await generateRegistrationOptions({
    rpName: 'Marcomm Portal Admin',
    rpID: rpId,
    userName: email,
    userDisplayName: email,
    userID: await adminWebAuthnUserId(email),
    timeout: 60_000,
    attestationType: 'none',
    supportedAlgorithmIDs: [-7, -257],
    excludeCredentials: existing.map((entry) => ({
      id: entry.credentialId,
      transports: entry.transports,
    })),
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'required',
    },
  });
  const token = await issueAdminWebAuthnChallenge(email, 'registration', options.challenge);
  return { options, cookie: adminWebAuthnCookie(token) };
}

export async function createAdminPasskeyAuthenticationOptions(
  request: Request,
  email: string,
  existing: Array<{ credentialId: string; transports: string[] }>,
) {
  const { rpId } = getAdminWebAuthnConfig(request);
  const options = await generateAuthenticationOptions({
    rpID: rpId,
    allowCredentials: existing.map((entry) => ({
      id: entry.credentialId,
      transports: entry.transports,
    })),
    timeout: 60_000,
    userVerification: 'required',
  });
  const token = await issueAdminWebAuthnChallenge(email, 'login', options.challenge);
  return { options, cookie: adminWebAuthnCookie(token) };
}

export async function verifyAdminPasskeyRegistration(
  request: Request,
  response: RegistrationResponseJSON,
  expectedChallenge: string,
) {
  const { rpId, origin } = getAdminWebAuthnConfig(request);
  return verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpId,
    requireUserVerification: true,
    supportedAlgorithmIDs: [-7, -257],
  });
}

export async function verifyAdminPasskeyAuthentication(
  request: Request,
  response: AuthenticationResponseJSON,
  expectedChallenge: string,
  credential: WebAuthnCredential,
) {
  const { rpId, origin } = getAdminWebAuthnConfig(request);
  return verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpId,
    credential,
    requireUserVerification: true,
    advancedFIDOConfig: { userVerification: 'required' },
  });
}

export function isCredentialResponse(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    item.type === 'public-key' &&
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    item.id.length <= 2048 &&
    typeof item.rawId === 'string' &&
    Boolean(item.response && typeof item.response === 'object' && !Array.isArray(item.response))
  );
}
