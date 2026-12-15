import { getAdminPasswordPepper, getDb } from '@/db';
import {
  audit,
  enforceRateLimit,
  hashAdminPassword,
  passwordPolicyError,
  secureSecretMatch,
  sha256,
} from '@/lib/rsvp-server';
import { readJsonRecord } from '@/lib/json-request';

export async function POST(request: Request) {
  const parsedBody = await readJsonRecord(request);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.value;
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
  const retryAfter = await enforceRateLimit(request, 'admin-password-recovery', 'reset', 5, 600_000, 900_000);
  if (retryAfter)
    return Response.json(
      { error: 'Too many attempts. Please wait and request a new recovery link.' },
      { status: 429, headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'no-store' } },
    );
  if (!token || token.length > 200)
    return Response.json({ error: 'This recovery link is invalid.' }, { status: 400 });
  if (newPassword !== confirmPassword)
    return Response.json({ error: 'New password and confirmation do not match.' }, { status: 400 });
  const policyError = passwordPolicyError(newPassword);
  if (policyError) return Response.json({ error: policyError }, { status: 400 });

  const tokenHash = await sha256(token);
  const now = Date.now();
  const recovery = await getDb()
    .prepare('SELECT token_hash AS tokenHash,email FROM admin_password_recovery_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>?')
    .bind(tokenHash, now)
    .first<{ tokenHash: string; email: string }>();
  if (!recovery || !(await secureSecretMatch(tokenHash, recovery.tokenHash)))
    return Response.json({ error: 'This recovery link has expired or has already been used.' }, { status: 400 });

  const pepper = getAdminPasswordPepper();
  if (!pepper)
    return Response.json({ error: 'Password security is temporarily unavailable.' }, { status: 503 });
  const credential = await hashAdminPassword(newPassword, '', pepper);
  const db = getDb();
  const results = await db.batch([
    db.prepare(
      `UPDATE admins
       SET auth_version=auth_version+1,password_hash=?,password_salt=?,password_updated_at=?
       WHERE email=? AND active=1
         AND EXISTS (
           SELECT 1 FROM admin_password_recovery_tokens
           WHERE token_hash=? AND email=? AND used_at IS NULL AND expires_at>?
         )`,
    ).bind(credential.hash, credential.salt, now, recovery.email, tokenHash, recovery.email, now),
    db.prepare(
      `UPDATE admin_password_recovery_tokens
       SET used_at=?
       WHERE token_hash=? AND email=? AND used_at IS NULL AND expires_at>?
         AND EXISTS (SELECT 1 FROM admins WHERE email=? AND active=1)`,
    ).bind(now, tokenHash, recovery.email, now, recovery.email),
    db.prepare('DELETE FROM admin_sessions WHERE email=?').bind(recovery.email),
    db.prepare('DELETE FROM admin_mfa_challenges WHERE email=?').bind(recovery.email),
    db.prepare('DELETE FROM admin_password_recovery_tokens WHERE email=? AND token_hash<>?').bind(recovery.email, tokenHash),
  ]);
  if (!results[0]?.meta.changes || !results[1]?.meta.changes)
    return Response.json({ error: 'This recovery link has already been used or the account is unavailable.' }, { status: 409 });

  await audit(recovery.email, 'admin.password.recover', 'admin', recovery.email, 'Password reset with a one-time recovery link; all sessions revoked.');
  return Response.json(
    { ok: true, message: 'Password reset successfully. You can now sign in.' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
