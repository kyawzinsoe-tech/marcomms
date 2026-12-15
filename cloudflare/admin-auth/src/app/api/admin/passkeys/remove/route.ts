import { getDb } from '@/db';
import { readJsonRecord } from '@/lib/json-request';
import { audit, enforceRateLimit, requireAdmin } from '@/lib/rsvp-server';
import { getAdminWebAuthnConfig, verifyAdminTotpStepUp } from '@/lib/admin-webauthn';

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    getAdminWebAuthnConfig(request);
  } catch {
    return Response.json({ error: 'Passkey management is unavailable for this website origin.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  const limited = await enforceRateLimit(request, 'admin-passkey-manage', admin.email, 5, 600_000, 900_000);
  if (limited)
    return Response.json({ error: 'Too many passkey attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': String(limited), 'Cache-Control': 'no-store' } });
  const parsed = await readJsonRecord(request);
  if (!parsed.ok) return parsed.response;
  const id = Number(parsed.value.id);
  const code = typeof parsed.value.code === 'string' ? parsed.value.code.trim() : '';
  if (!Number.isInteger(id) || id < 1)
    return Response.json({ error: 'Choose a passkey to remove.' }, { status: 400 });
  if (!(await verifyAdminTotpStepUp(admin.email, code)))
    return Response.json({ error: 'Enter a fresh code from your authenticator app to remove a passkey.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const removed = await getDb()
    .prepare('DELETE FROM admin_passkeys WHERE id=? AND email=? RETURNING id')
    .bind(id, admin.email)
    .first<{ id: number }>();
  if (!removed)
    return Response.json({ error: 'Passkey not found. Refresh the list and try again.' }, { status: 404 });
  await audit(admin.email, 'admin.passkey.removed', 'admin', admin.email, 'Passkey removed; TOTP MFA remains enabled.');
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
