import { getAdminPasswordPepper, getDb } from '@/db';
import {
  clearRateLimit,
  enforceRateLimit,
  hashAdminPassword,
  passwordPolicyError,
  readCookie,
  requireAdmin,
  sha256,
  verifyAdminPassword,
} from '@/lib/rsvp-server';
import { readJsonRecord } from '@/lib/json-request';

export async function PATCH(request: Request) {
 try {
  const admin = await requireAdmin(request);
  if (!admin)
    return Response.json({ error: 'Admin sign-in is required.' }, { status: 401 });

  const parsedBody = await readJsonRecord(request);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.value;
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
  if (newPassword !== confirmPassword)
    return Response.json({ error: 'New password and confirmation do not match.' }, { status: 400 });
  const policyError = passwordPolicyError(newPassword);
  if (policyError) return Response.json({ error: policyError }, { status: 400 });
  if (currentPassword === newPassword)
    return Response.json({ error: 'Choose a password different from the current password.' }, { status: 400 });

  const retryAfter = await enforceRateLimit(
    request,
    'admin-password-change',
    admin.email,
    5,
    600_000,
    900_000,
  );
  if (retryAfter)
    return Response.json(
      { error: 'Too many password-change attempts. Please wait and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfter),
          'Cache-Control': 'no-store',
        },
      },
    );

  const row = await getDb()
    .prepare('SELECT password_hash AS passwordHash,password_salt AS passwordSalt FROM admins WHERE email=? AND active=1')
    .bind(admin.email)
    .first<{ passwordHash: string | null; passwordSalt: string | null }>();
  const pepper = getAdminPasswordPepper();
  if (!pepper)
    return Response.json({ error: 'Password security key is unavailable. Please contact the site administrator.' }, { status: 503 });
  const currentValid = Boolean(
    row?.passwordHash &&
    row.passwordSalt &&
    await verifyAdminPassword(currentPassword, row.passwordHash, row.passwordSalt, pepper),
  );
  if (!currentValid)
    return Response.json({ error: 'Current password is incorrect.' }, { status: 401 });

  const credential = await hashAdminPassword(newPassword, '', pepper);
  const token = readCookie(request, '__Host-marcomm_admin_session');
  const currentTokenHash = token ? await sha256(token) : '';
  const now = Date.now();
  const db = getDb();
  const results = await db.batch([
    db.prepare(
      'UPDATE admins SET auth_version=auth_version+1,password_hash=?,password_salt=?,password_updated_at=? WHERE email=? AND active=1',
    ).bind(credential.hash, credential.salt, now, admin.email),
    db.prepare('DELETE FROM admin_sessions WHERE email=? AND token_hash<>?').bind(admin.email, currentTokenHash),
    db.prepare('DELETE FROM admin_mfa_challenges WHERE email=?').bind(admin.email),
    db.prepare(
      `INSERT INTO audit_logs (actor_email,action,target_type,target_id,detail,created_at)
       SELECT ?,'admin.password.change','admin',?,'Password changed; other sessions revoked.',?
       WHERE EXISTS (
         SELECT 1 FROM admins WHERE email=? AND active=1 AND password_hash=?
       )`,
    ).bind(admin.email, admin.email, now, admin.email, credential.hash),
  ]);
  if (!results[0]?.meta.changes || !results[3]?.meta.changes)
    return Response.json(
      { error: 'The Admin account changed before the password update completed. Please sign in again.' },
      { status: 409, headers: { 'Cache-Control': 'no-store' } },
    );
  try {
    await clearRateLimit(request, 'admin-password-change', admin.email);
  } catch (error) {
    console.error('password-change rate-limit cleanup failed', error instanceof Error ? error.name : 'unknown');
  }
  return Response.json({ ok: true, message: 'Password updated. Other signed-in devices have been logged out.' }, { headers: { 'Cache-Control': 'no-store' } });
 } catch (error) {
  console.error('admin password update failed', error instanceof Error ? error.name : 'unknown');
  return Response.json({ error: 'Password update failed before it reached the database. Please retry once.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
 }
}
