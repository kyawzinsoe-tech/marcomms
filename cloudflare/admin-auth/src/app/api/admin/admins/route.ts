import {env} from 'cloudflare:workers';
import {sendAdminSignInLink} from '@/lib/email-sign-in';
import { getDb } from '@/db';
import { readJsonRecord } from '@/lib/json-request';
import { audit, enforceRateLimit, normalizeEmail, requireAdmin } from '@/lib/rsvp-server';
import { verifyAdminTotpStepUp } from '@/lib/admin-webauthn';
import { allowedAdminEmail, sendPasswordLink } from '@/lib/password-links';

export async function GET(request: Request) {
  const actor = await requireAdmin(request);
  if (actor?.role !== 'super_admin') return Response.json({ error: 'Super Admin required.' }, { status: 403 });
  const rows = await getDb().prepare('SELECT email,role,scope,active,mfa_enabled_at AS mfaEnabledAt FROM admins ORDER BY email').all();
  return Response.json({ rows: rows.results }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const actor = await requireAdmin(request);
  if (actor?.role !== 'super_admin') return Response.json({ error: 'Super Admin required.' }, { status: 403 });
  const parsed = await readJsonRecord(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.value;
  const email = normalizeEmail(body.email);
  const action = body.action;
  const role = body.role === 'super_admin' ? 'super_admin' : 'admin';
  const scope = typeof body.scope === 'string' ? body.scope.trim().slice(0, 100) : '';
  if (!allowedAdminEmail(email) || !['create', 'reset'].includes(String(action)) ||
      (action === 'create' && role === 'admin' && scope !== 'portal') || email === actor.email)
    return Response.json({ error: 'Choose another corporate account and a valid action; admins need a scope.' }, { status: 400 });
  if (await enforceRateLimit(request, 'admin-directory', actor.email, 5))
    return Response.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!await verifyAdminTotpStepUp(actor.email, code))
    return Response.json({ error: 'A fresh authenticator code is required.' }, { status: 401 });
  const db = getDb();
  const existing = await db.prepare('SELECT email FROM admins WHERE email=? AND active=1').bind(email).first();
  if (action === 'create') {
    if (existing) return Response.json({ error: 'Account already exists. Choose reset.' }, { status: 409 });
    try {
      await db.prepare('INSERT INTO admins (email,role,scope,active,created_by,created_at) VALUES (?,?,?,1,?,?)')
        .bind(email, role, role === 'admin' ? scope : null, actor.email, Date.now()).run();
    } catch { return Response.json({ error: 'Account already exists or could not be created.' }, { status: 409 }); }
  } else if (!existing) return Response.json({ error: 'Active account not found.' }, { status: 404 });
  const result = await (env.EMAIL_LINK_LOGIN==='true'?sendAdminSignInLink(email):sendPasswordLink(email));
  await audit(actor.email, 'admin.password.link', 'admin', email, result.sent ? 'Setup or reset email sent.' : 'Email not sent.');
  return Response.json({ ok: result.sent, message: result.sent ? 'One-time link sent.' :
    'Email was not sent. Check the email binding or wait 60 seconds before retrying.' },
    { status: result.sent ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
