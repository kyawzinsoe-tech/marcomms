import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { randomToken, sha256 } from '@/lib/rsvp-server';
import { sendAdminSetupEmail } from '@/lib/admin-email';

export function allowedAdminEmail(email: string) {
  const domain = (env.ADMIN_EMAIL_DOMAIN || '').trim().toLowerCase();
  return Boolean(domain && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.split('@')[1] === domain);
}
export async function sendPasswordLink(email: string) {
  const origin = new URL(env.APP_ORIGIN).origin;
  if (!origin.startsWith('https://')) throw new Error('APP_ORIGIN must use HTTPS.');
  const token = randomToken();
  const now = Date.now();
  const hash = await sha256(token);
  const inserted = await getDb().prepare(
    `INSERT INTO admin_password_recovery_tokens (token_hash,email,expires_at,created_at)
     SELECT ?,email,?,? FROM admins WHERE email=? AND active=1
       AND NOT EXISTS (SELECT 1 FROM admin_password_recovery_tokens WHERE email=? AND created_at>?)`
  ).bind(hash, now + 30 * 60_000, now, email, email, now - 60_000).run();
  if (!inserted.meta.changes) return { sent: false, limited: true };
  const result = await sendAdminSetupEmail(email, origin + '/admin/reset#token=' + encodeURIComponent(token));
  if(!result.sent)await getDb().prepare('DELETE FROM admin_password_recovery_tokens WHERE token_hash=?').bind(hash).run();
  return { sent: result.sent, limited: false };
}
