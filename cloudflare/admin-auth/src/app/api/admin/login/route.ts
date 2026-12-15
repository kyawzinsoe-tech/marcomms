import { getAdminPasswordPepper, getDb } from '@/db';
import {
  audit,
  enforceRateLimit,
  isEmail,
  normalizeEmail,
  hashAdminPassword,
  verifyAdminPassword,
} from '@/lib/rsvp-server';
import { verifyTurnstile } from '@/lib/turnstile';
import { readJsonRecord } from '@/lib/json-request';
import {
  adminMfaChallengeCookie,
  issueAdminMfaChallenge,
} from '@/lib/admin-mfa';
import { getAdminWebAuthnConfig, listAdminPasskeysForRp } from '@/lib/admin-webauthn';

// A fixed, non-secret salt makes unknown/inactive-account failures perform the
// same expensive password derivation as known accounts, reducing timing-based
// email enumeration without creating a reusable credential.
const DUMMY_ADMIN_PASSWORD_SALT = 'AAAAAAAAAAAAAAAAAAAAAA';

export async function POST(request: Request) {
  const parsedBody = await readJsonRecord(request);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.value;
  const turnstile = await verifyTurnstile(request, body.turnstileToken, 'admin_login');
  if (!turnstile.ok)
    return Response.json({ error: turnstile.error }, { status: turnstile.status });
  const email = normalizeEmail(body.email);
  const pin = typeof body.pin === 'string' ? body.pin : '';
  if (pin.length > 128) return Response.json({error:'Invalid corporate email or password.'},{status:401});
  const ipRetryAfter = await enforceRateLimit(
    request,
    'admin-login-ip',
    'all',
    100,
    600_000,
    900_000,
  );
  if (ipRetryAfter)
    return Response.json(
      { error: 'Too many sign-in attempts from this network. Please wait and try again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(ipRetryAfter), 'Cache-Control': 'no-store' },
      },
    );
  const retryAfter = await enforceRateLimit(request, 'admin-login', email || 'invalid', 5, 600_000, 900_000);
  if (retryAfter) return Response.json({ error: 'Too many sign-in attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'no-store' } });
  const scopedAdmin = await getDb()
    .prepare('SELECT auth_version AS authVersion,email,password_hash AS passwordHash,password_salt AS passwordSalt,mfa_secret_encrypted AS mfaSecretEncrypted,mfa_enabled_at AS mfaEnabledAt FROM admins WHERE email=? AND active=1')
    .bind(email)
    .first<{ authVersion: number; email: string; passwordHash: string | null; passwordSalt: string | null; mfaSecretEncrypted: string | null; mfaEnabledAt: number | null }>();
  const pepper = getAdminPasswordPepper();
  let validSecret = false;
  if (scopedAdmin?.passwordHash && scopedAdmin.passwordSalt) {
    validSecret = await verifyAdminPassword(
      pin,
      scopedAdmin.passwordHash,
      scopedAdmin.passwordSalt,
      pepper,
    );
  } else {
    await hashAdminPassword(pin, DUMMY_ADMIN_PASSWORD_SALT, pepper);
  }
  if (!isEmail(email) || !scopedAdmin || !validSecret) {
    await audit('anonymous','admin.sign_in.failed','authentication',undefined,'Sign-in details were not verified.');
    return Response.json({ error: 'Invalid corporate email or password.' }, { status: 401 });
  }
  if (scopedAdmin.passwordHash && !scopedAdmin.passwordHash.startsWith('pbkdf2')) {
    const upgraded = await hashAdminPassword(pin, '', pepper);
    await getDb().prepare('UPDATE admins SET password_hash=?,password_salt=?,password_updated_at=? WHERE email=?')
      .bind(upgraded.hash, upgraded.salt, Date.now(), email).run();
  }
  if (scopedAdmin.mfaEnabledAt && !scopedAdmin.mfaSecretEncrypted)
    return Response.json(
      { error: 'Admin MFA is in an incomplete state. Ask a Super Admin to reset MFA.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  const purpose = scopedAdmin.mfaEnabledAt ? 'login' : 'setup';
  const challenge = await issueAdminMfaChallenge(email, purpose, scopedAdmin.authVersion);
  let passkeyAvailable = false;
  if (purpose === 'login') {
    try {
      const { rpId } = getAdminWebAuthnConfig(request);
      const registered = await listAdminPasskeysForRp(email, rpId);
      passkeyAvailable = false; // TOTP remains mandatory.
    } catch {
      // Password and authenticator-code sign-in remain available on origins
      // that are not approved for passkeys.
    }
  }
  return Response.json(
    {
      ...(purpose === 'login' ? { mfaRequired: true } : { mfaSetupRequired: true }),
      ...(purpose === 'login' ? { passkeyAvailable } : {}),
      email,
    },
    {
      headers: {
        'Set-Cookie': adminMfaChallengeCookie(challenge),
        'Cache-Control': 'no-store',
      },
    },
  );
}
