import { getDb } from '@/db';
import { completeAdminSignIn } from '@/lib/admin-auth';
import {
  decryptTotpSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  normalizeRecoveryCode,
  verifyTotp,
} from '@/lib/admin-mfa';
import { readJsonRecord } from '@/lib/json-request';
import {
  enforceRateLimit,
  readCookie,
  sha256,
} from '@/lib/rsvp-server';

type MfaChallenge = {
  authVersion: number;
  email: string;
  purpose: 'setup' | 'login';
  secret: string | null;
  enabledAt: number | null;
  lastStep: number;
};

function fail(error: string, status: number) {
  return Response.json(
    { error },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(request: Request) {
  const parsedBody = await readJsonRecord(request);
  if (!parsedBody.ok) return parsedBody.response;
  const code =
    typeof parsedBody.value.code === 'string'
      ? parsedBody.value.code.trim().slice(0, 64)
      : '';
  const token = readCookie(request, 'marcomm_admin_mfa_challenge');
  if (!token) return fail('Sign-in step expired. Request a new sign-in email and try again.', 401);

  const db = getDb();
  const now = Date.now();
  const tokenHash = await sha256(token);
  const challenge = await db
    .prepare(
      `SELECT c.auth_version AS authVersion,c.email,c.purpose,a.mfa_secret_encrypted AS secret,
              a.mfa_enabled_at AS enabledAt,a.mfa_last_step AS lastStep
       FROM admin_mfa_challenges c
       JOIN admins a ON a.email=c.email AND a.active=1 AND a.auth_version=c.auth_version
       WHERE c.token_hash=? AND c.expires_at>?`,
    )
    .bind(tokenHash, now)
    .first<MfaChallenge>();
  if (!challenge) return fail('Sign-in step expired. Request a new sign-in email and try again.', 401);

  const retryAfter = await enforceRateLimit(
    request,
    'admin-mfa',
    challenge.email,
    5,
    600_000,
    900_000,
  );
  if (retryAfter)
    return Response.json(
      { error: 'Too many verification attempts. Please wait and sign in again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfter),
          'Cache-Control': 'no-store',
        },
      },
    );

  const setup = challenge.purpose === 'setup' && !challenge.enabledAt;
  const login =
    challenge.purpose === 'login' &&
    Boolean(challenge.enabledAt) &&
    Boolean(challenge.secret);
  if ((!setup && !login) || !challenge.secret)
    return fail('MFA verification is unavailable. Ask a Super Admin to reset MFA.', 409);

  let secret = '';
  try {
    secret = await decryptTotpSecret(challenge.secret);
  } catch (error) {
    console.error('admin MFA secret could not be decrypted', error instanceof Error ? error.name : 'unknown');
    return fail('MFA verification is temporarily unavailable.', 503);
  }

  const acceptedStep = await verifyTotp(secret, code, challenge.lastStep, now);
  let recoveryCodeHash = '';
  if (login && acceptedStep === null && !/^\d{6}$/.test(code)) {
    const normalized = normalizeRecoveryCode(code);
    if (normalized.length === 16)
      recoveryCodeHash = await hashRecoveryCode(challenge.email, normalized);
  }
  if (acceptedStep === null && !recoveryCodeHash)
    return fail('That code is incorrect or expired. Try the current code in your authenticator app.', 401);

  const consumedChallenge = await db
    .prepare(
      `DELETE FROM admin_mfa_challenges
       WHERE token_hash=? AND email=? AND purpose=? AND expires_at>?
       RETURNING email`,
    )
    .bind(tokenHash, challenge.email, challenge.purpose, now)
    .first<{ email: string }>();
  if (!consumedChallenge)
    return fail('This sign-in step was already used. Sign in again.', 409);

  if (setup && acceptedStep !== null) {
    const updated = await db
      .prepare(
        `UPDATE admins
         SET mfa_enabled_at=?,mfa_last_step=?
         WHERE email=? AND active=1 AND mfa_enabled_at IS NULL
           AND mfa_secret_encrypted=? AND mfa_last_step<?
         RETURNING email`,
      )
      .bind(now, acceptedStep, challenge.email, challenge.secret, acceptedStep)
      .first<{ email: string }>();
    if (!updated)
      return fail('MFA setup changed during this request. Sign in again.', 409);

    const { codes, hashes } = await generateRecoveryCodes(challenge.email);
    await db.batch([
      db.prepare('DELETE FROM admin_mfa_recovery_codes WHERE email=?').bind(challenge.email),
      ...hashes.map((hash) =>
        db.prepare('INSERT INTO admin_mfa_recovery_codes (email,code_hash,created_at) VALUES (?,?,?)')
          .bind(challenge.email, hash, now),
      ),
      db.prepare(
        `INSERT INTO audit_logs (actor_email,action,target_type,target_id,detail,created_at)
         VALUES (?,'admin.mfa.enabled','admin',?,'TOTP MFA enabled; recovery codes issued.',?)`,
      ).bind(challenge.email, challenge.email, now),
    ]);
    return completeAdminSignIn(request, challenge.email, challenge.authVersion, codes);
  }

  if (login && acceptedStep !== null) {
    const updated = await db
      .prepare(
        `UPDATE admins SET mfa_last_step=?
         WHERE email=? AND active=1 AND mfa_enabled_at IS NOT NULL
           AND mfa_secret_encrypted=? AND mfa_last_step<?
         RETURNING email`,
      )
      .bind(acceptedStep, challenge.email, challenge.secret, acceptedStep)
      .first<{ email: string }>();
    if (!updated)
      return fail('That code was already used. Wait for a new code and sign in again.', 401);
    return completeAdminSignIn(request, challenge.email, challenge.authVersion);
  }

  if (login && recoveryCodeHash) {
    const consumedRecoveryCode = await db
      .prepare(
        `UPDATE admin_mfa_recovery_codes SET used_at=?
         WHERE email=? AND code_hash=? AND used_at IS NULL
         RETURNING id`,
      )
      .bind(now, challenge.email, recoveryCodeHash)
      .first<{ id: number }>();
    if (!consumedRecoveryCode)
      return fail('That recovery code was already used or is invalid.', 401);
    await db.prepare(
      `INSERT INTO audit_logs (actor_email,action,target_type,target_id,detail,created_at)
       VALUES (?,'admin.mfa.recovery_used','admin',?,'One-time MFA recovery code used.',?)`,
    ).bind(challenge.email, challenge.email, now).run();
    return completeAdminSignIn(request, challenge.email, challenge.authVersion);
  }

  return fail('MFA verification failed. Sign in again.', 401);
}
