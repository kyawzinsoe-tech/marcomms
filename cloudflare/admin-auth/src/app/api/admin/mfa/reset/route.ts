import { getDb } from '@/db';
import { readJsonRecord } from '@/lib/json-request';
import { enforceRateLimit, normalizeEmail, requireAdmin } from '@/lib/rsvp-server';
import { verifyAdminTotpStepUp } from '@/lib/admin-webauthn';

export async function POST(request: Request) {
  const actor = await requireAdmin(request);
  if (!actor || actor.role !== 'super_admin')
    return Response.json(
      { error: 'Super Admin access is required.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  const parsedBody = await readJsonRecord(request);
  if (!parsedBody.ok) return parsedBody.response;
  if (await enforceRateLimit(request, 'admin-mfa-reset', actor.email, 5))
    return Response.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  const code = typeof parsedBody.value.code === 'string' ? parsedBody.value.code.trim() : '';
  if (!await verifyAdminTotpStepUp(actor.email, code))
    return Response.json({ error: 'A fresh authenticator code is required.' }, { status: 401 });
  const email = normalizeEmail(parsedBody.value.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return Response.json(
      { error: 'Enter a valid Admin email.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  if (email === actor.email)
    return Response.json(
      { error: 'Use an unused MFA recovery code or ask another Super Admin to reset your MFA.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );

  const db = getDb();
  const target = await db
    .prepare('SELECT email FROM admins WHERE email=?')
    .bind(email)
    .first<{ email: string }>();
  if (!target)
    return Response.json(
      { error: 'Admin account not found.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    );

  const now = Date.now();
  const result = await db.batch([
    db.prepare(
      `UPDATE admins SET auth_version=auth_version+1,mfa_secret_encrypted=NULL,mfa_enabled_at=NULL,mfa_last_step=-1
       WHERE email=?`,
    ).bind(email),
    db.prepare('DELETE FROM admin_sessions WHERE email=?').bind(email),
    db.prepare('DELETE FROM admin_mfa_challenges WHERE email=?').bind(email),
    db.prepare('DELETE FROM admin_mfa_recovery_codes WHERE email=?').bind(email),
    db.prepare(
      `INSERT INTO audit_logs (actor_email,action,target_type,target_id,detail,created_at)
       SELECT ?,'admin.mfa.reset','admin',?,'MFA reset by Super Admin; sessions revoked and re-enrollment required.',?
       WHERE EXISTS (SELECT 1 FROM admins WHERE email=?)`,
    ).bind(actor.email, email, now, email),
  ]);
  if (!result[0]?.meta.changes || !result[4]?.meta.changes)
    return Response.json(
      { error: 'MFA reset did not complete. Refresh the directory and retry.' },
      { status: 409, headers: { 'Cache-Control': 'no-store' } },
    );
  return Response.json(
    { ok: true, message: 'MFA was reset. This Admin must set it up again at their next sign-in.' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
