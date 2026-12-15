import { getDb } from '@/db';
import { adminDeviceFromUserAgent } from '@/lib/admin-device';
import { sendAdminLoginAlert } from '@/lib/admin-email';
import { adminMfaChallengeCookie } from '@/lib/admin-mfa';
import { clearAdminWebAuthnCookie } from '@/lib/admin-webauthn';
import {
  adminSessionCookie,
  clearRateLimit,
  randomToken,
  sha256,
} from '@/lib/rsvp-server';

export async function completeAdminSignIn(
  request: Request,
  email: string,
  authVersion: number,
  recoveryCodes?: string[],
) {
  const db = getDb();
  const token = randomToken();
  const tokenHash = await sha256(token);
  const now = Date.now();
  const device = adminDeviceFromUserAgent(request.headers.get('user-agent'));
  const results = await db.batch([
    db.prepare('DELETE FROM admin_sessions WHERE expires_at<=?').bind(now),
    db.prepare('DELETE FROM admin_mfa_challenges WHERE email=?').bind(email),
    db.prepare('DELETE FROM admin_webauthn_challenges WHERE email=?').bind(email),
    db.prepare('INSERT INTO admin_sessions (token_hash,email,expires_at,created_at,device_type,browser,operating_system,last_seen_at,mfa_verified_at,auth_version) SELECT ?,email,?,?,?,?,?,?,?,auth_version FROM admins WHERE email=? AND auth_version=? AND active=1 AND mfa_enabled_at IS NOT NULL')
      .bind(tokenHash, now + 1_800_000, now, device.deviceType, device.browser, device.operatingSystem, now, now, email, authVersion),
    db.prepare('INSERT INTO admin_login_events (email,device_type,browser,operating_system,created_at) VALUES (?,?,?,?,?)')
      .bind(email, device.deviceType, device.browser, device.operatingSystem, now),
  ]);
  if(!results[3]?.meta.changes)return Response.json({error:'Sign-in changed. Please sign in again.'},{status:401});
  await db.prepare("INSERT INTO audit_logs(actor_email,action,target_type,target_id,detail,created_at) VALUES (?,'admin.sign_in','admin',?,'MFA verified.',?)").bind(email,email,now).run();
  const alert = await sendAdminLoginAlert(email, device, now);
  if (!alert.sent) console.error('admin login security alert could not be sent');
  for (const category of ['admin-login', 'admin-mfa', 'admin-passkey', 'admin-passkey-options', 'admin-passkey-manage']) {
    try {
      await clearRateLimit(request, category, email);
    } catch (error) {
      console.error(category + ' rate-limit cleanup failed', error instanceof Error ? error.name : 'unknown');
    }
  }
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  headers.append('Set-Cookie', adminSessionCookie(token, 1_800));
  headers.append('Set-Cookie', adminMfaChallengeCookie('', 0));
  headers.append('Set-Cookie', clearAdminWebAuthnCookie());
  return Response.json(
    { ok: true, ...(recoveryCodes ? { recoveryCodes } : {}) },
    { headers },
  );
}
