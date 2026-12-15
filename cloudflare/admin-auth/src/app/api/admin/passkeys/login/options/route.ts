import { getDb } from '@/db';
import { createAdminPasskeyAuthenticationOptions, getAdminWebAuthnConfig, listAdminPasskeysForRp } from '@/lib/admin-webauthn';
import { readCookie, sha256, enforceRateLimit } from '@/lib/rsvp-server';

type ChallengeRow = { email: string };

export async function POST(request: Request) {
  let rpId: string;
  try {
    ({ rpId } = getAdminWebAuthnConfig(request));
  } catch {
    return Response.json({ error: 'Passkey sign-in is unavailable for this website origin.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  const token = readCookie(request, 'marcomm_admin_mfa_challenge');
  if (!token) return Response.json({ error: 'Sign-in step expired. Enter your password and try again.' }, { status: 401 });
  const db = getDb();
  const now = Date.now();
  const challenge = await db
    .prepare(
      `SELECT c.email FROM admin_mfa_challenges c
       JOIN admins a ON a.email=c.email
       WHERE c.token_hash=? AND c.purpose='login' AND c.expires_at>?
         AND a.active=1 AND a.mfa_enabled_at IS NOT NULL AND a.mfa_secret_encrypted IS NOT NULL`,
    )
    .bind(await sha256(token), now)
    .first<ChallengeRow>();
  if (!challenge) return Response.json({ error: 'Sign-in step expired. Enter your password and try again.' }, { status: 401 });
  const limited = await enforceRateLimit(request, 'admin-passkey-options', challenge.email, 10, 600_000, 900_000);
  if (limited)
    return Response.json({ error: 'Too many passkey attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': String(limited), 'Cache-Control': 'no-store' } });
  const rows = await listAdminPasskeysForRp(challenge.email, rpId);
  if (!rows.results.length)
    return Response.json({ error: 'No passkey is registered for this Admin. Use the authenticator code.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  try {
    const created = await createAdminPasskeyAuthenticationOptions(
      request,
      challenge.email,
      rows.results.map((row) => ({ credentialId: row.credentialId, transports: JSON.parse(row.transports) as string[] })),
    );
    return Response.json({ options: created.options }, { headers: { 'Set-Cookie': created.cookie, 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Passkey sign-in is unavailable for this website origin.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
