import type { RegistrationResponseJSON } from '@simplewebauthn/server';
import { getDb } from '@/db';
import {
  consumeAdminWebAuthnChallenge,
  getAdminWebAuthnConfig,
  isCredentialResponse,
  readAdminWebAuthnChallenge,
  publicKeyToStorage,
  verifyAdminPasskeyRegistration,
} from '@/lib/admin-webauthn';
import { readJsonRecord } from '@/lib/json-request';
import { audit, requireAdmin } from '@/lib/rsvp-server';

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  let rpId: string;
  try {
    ({ rpId } = getAdminWebAuthnConfig(request));
  } catch {
    return Response.json({ error: 'Passkey setup is unavailable for this website origin.', errorMm: 'ဒီဝဘ်ဆိုက်လိပ်စာအတွက် Passkey အသစ်ထည့်ခွင့် မသတ်မှတ်ထားပါ။' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  const parsed = await readJsonRecord(request);
  if (!parsed.ok) return parsed.response;
  const credential = parsed.value.credential;
  if (!isCredentialResponse(credential))
    return Response.json({ error: 'Passkey response is invalid. Start again.' }, { status: 400 });
  const challenge = await readAdminWebAuthnChallenge(request, admin.email, 'registration');
  if (!challenge)
    return Response.json({ error: 'Passkey setup expired. Start again.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  let result;
  try {
    result = await verifyAdminPasskeyRegistration(request, credential as unknown as RegistrationResponseJSON, challenge.challenge);
  } catch {
    result = { verified: false as const };
  }
  if (!result.verified)
    return Response.json({ error: 'The passkey could not be verified. Start again.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await consumeAdminWebAuthnChallenge(request, admin.email, 'registration')))
    return Response.json({ error: 'This passkey setup was already used. Start again.' }, { status: 409 });
  const info = result.registrationInfo;
  const transports = Array.isArray(credential.response && (credential.response as Record<string, unknown>).transports)
    ? (credential.response as Record<string, unknown>).transports as string[]
    : [];
  const now = Date.now();
  try {
    await getDb()
      .prepare(
        `INSERT INTO admin_passkeys
         (email,credential_id,public_key,signature_counter,transports,device_type,backed_up,created_at,rp_id)
         VALUES (?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        admin.email,
        info.credential.id,
        publicKeyToStorage(info.credential.publicKey),
        info.credential.counter,
        JSON.stringify(transports.filter((value) => typeof value === 'string').slice(0, 8)),
        info.credentialDeviceType,
        info.credentialBackedUp ? 1 : 0,
        now,
        rpId,
      )
      .run();
  } catch {
    return Response.json({ error: 'This passkey is already registered or could not be saved.' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }
  await audit(admin.email, 'admin.passkey.registered', 'admin', admin.email, `Passkey added; deviceType=${info.credentialDeviceType}; backedUp=${info.credentialBackedUp}.`);
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': 'marcomm_admin_webauthn_challenge=; Max-Age=0; Path=/api/admin/passkeys; HttpOnly; Secure; SameSite=Strict', 'Cache-Control': 'no-store' } });
}
