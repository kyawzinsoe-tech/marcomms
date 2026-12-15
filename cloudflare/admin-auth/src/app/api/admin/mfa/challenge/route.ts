import { getDb } from '@/db';
import { adminMfaChallengeCookie } from '@/lib/admin-mfa';
import { readCookie, sha256 } from '@/lib/rsvp-server';

function inactive() {
  return Response.json(
    { active: false },
    {
      headers: {
        'Set-Cookie': adminMfaChallengeCookie('', 0),
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function GET(request: Request) {
  const token = readCookie(request, 'marcomm_admin_mfa_challenge');
  if (!token) return inactive();
  const now = Date.now();
  const challenge = await getDb()
    .prepare(
      `SELECT c.email,c.purpose,c.expires_at AS expiresAt,
              a.mfa_secret_encrypted AS mfaSecretEncrypted,
              a.mfa_enabled_at AS mfaEnabledAt
       FROM admin_mfa_challenges c
       JOIN admins a ON a.email=c.email AND a.active=1 AND a.auth_version=c.auth_version
       WHERE c.token_hash=? AND c.expires_at>?`,
    )
    .bind(await sha256(token), now)
    .first<{
      email: string;
      purpose: 'setup' | 'login';
      expiresAt: number;
      mfaSecretEncrypted: string | null;
      mfaEnabledAt: number | null;
    }>();
  if (!challenge) return inactive();
  const setupIsValid = challenge.purpose === 'setup' && !challenge.mfaEnabledAt;
  const loginIsValid =
    challenge.purpose === 'login' &&
    Boolean(challenge.mfaEnabledAt) &&
    Boolean(challenge.mfaSecretEncrypted);
  if (!setupIsValid && !loginIsValid) return inactive();
  return Response.json(
    {
      active: true,
      stage: setupIsValid ? 'setup' : 'verify',
      email: challenge.email,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    },
  );
}
