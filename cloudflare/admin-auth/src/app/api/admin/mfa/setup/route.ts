import { getDb } from '@/db';
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpSecret,
  totpSetupUri,
} from '@/lib/admin-mfa';
import { readCookie, sha256 } from '@/lib/rsvp-server';

function errorResponse(error: string, status: number) {
  return Response.json(
    { error },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(request: Request) {
  const token = readCookie(request, 'marcomm_admin_mfa_challenge');
  if (!token) return errorResponse('Sign-in step expired. Sign in again.', 401);
  const db = getDb();
  const tokenHash = await sha256(token);
  const challenge = await db
    .prepare(
      `SELECT c.email,a.mfa_secret_encrypted AS secret,a.mfa_enabled_at AS enabledAt
       FROM admin_mfa_challenges c
       JOIN admins a ON a.email=c.email AND a.active=1 AND a.auth_version=c.auth_version
       WHERE c.token_hash=? AND c.purpose='setup' AND c.expires_at>?`,
    )
    .bind(tokenHash, Date.now())
    .first<{ email: string; secret: string | null; enabledAt: number | null }>();
  if (!challenge) return errorResponse('MFA setup is unavailable. Sign in again.', 401);
  if (challenge.enabledAt)
    return errorResponse('MFA is already enabled for this account.', 409);

  try {
    let secret = challenge.secret ? await decryptTotpSecret(challenge.secret) : '';
    if (!secret) {
      secret = generateTotpSecret();
      const encrypted = await encryptTotpSecret(secret);
      await db
        .prepare(
          `UPDATE admins SET mfa_secret_encrypted=?
           WHERE email=? AND active=1 AND mfa_enabled_at IS NULL
             AND mfa_secret_encrypted IS NULL`,
        )
        .bind(encrypted, challenge.email)
        .run();
      const stored = await db
        .prepare(
          `SELECT mfa_secret_encrypted AS secret FROM admins
           WHERE email=? AND active=1 AND mfa_enabled_at IS NULL`,
        )
        .bind(challenge.email)
        .first<{ secret: string | null }>();
      if (!stored?.secret)
        return errorResponse('MFA setup changed during this request. Sign in again.', 409);
      secret = await decryptTotpSecret(stored.secret);
    }
    return Response.json(
      {
        email: challenge.email,
        secret,
        issuer: 'Marcomm Portal Admin',
        setupUri: totpSetupUri(challenge.email, secret),
      },
      {
        headers: {
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        },
      },
    );
  } catch (error) {
    console.error('admin MFA setup secret preparation failed', error instanceof Error ? error.name : 'unknown');
    return errorResponse(
      'MFA setup is temporarily unavailable. Contact the site administrator.',
      503,
    );
  }
}
