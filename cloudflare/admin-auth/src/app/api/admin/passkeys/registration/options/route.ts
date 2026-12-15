import { getDb } from '@/db';
import { createAdminPasskeyOptions, getAdminWebAuthnConfig, listAdminPasskeysForRp, verifyAdminTotpStepUp } from '@/lib/admin-webauthn';
import { readJsonRecord } from '@/lib/json-request';
import { enforceRateLimit, requireAdmin } from '@/lib/rsvp-server';

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  let rpId: string;
  try {
    ({ rpId } = getAdminWebAuthnConfig(request));
  } catch {
    return Response.json({ error: 'Passkey setup is unavailable for this website origin.', errorMm: 'ဒီဝဘ်ဆိုက်လိပ်စာအတွက် Passkey အသစ်ထည့်ခွင့် မသတ်မှတ်ထားပါ။' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  const limited = await enforceRateLimit(request, 'admin-passkey-manage', admin.email, 5, 600_000, 900_000);
  if (limited)
    return Response.json({ error: 'Too many passkey attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': String(limited), 'Cache-Control': 'no-store' } });
  const parsed = await readJsonRecord(request);
  if (!parsed.ok) return parsed.response;
  const code = typeof parsed.value.code === 'string' ? parsed.value.code.trim() : '';
  if (!(await verifyAdminTotpStepUp(admin.email, code)))
    return Response.json({ error: 'Enter a fresh code from your authenticator app to add a passkey.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const totalPasskeys = await getDb()
    .prepare('SELECT COUNT(*) AS count FROM admin_passkeys WHERE email=?')
    .bind(admin.email)
    .first<{ count: number }>();
  if ((totalPasskeys?.count || 0) >= 10)
    return Response.json({ error: 'This Admin already has the maximum of 10 passkeys.' }, { status: 409 });
  const existing = await listAdminPasskeysForRp(admin.email, rpId);
  try {
    const created = await createAdminPasskeyOptions(
      request,
      admin.email,
      existing.results.map((row) => ({ credentialId: row.credentialId, transports: JSON.parse(row.transports) as string[] })),
    );
    return Response.json({ options: created.options }, { headers: { 'Set-Cookie': created.cookie, 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Passkey setup is unavailable for this website origin.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
