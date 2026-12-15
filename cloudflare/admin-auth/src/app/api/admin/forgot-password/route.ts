import { normalizeEmail, enforceRateLimit } from '@/lib/rsvp-server';
import { readJsonRecord } from '@/lib/json-request';
import { allowedAdminEmail, sendPasswordLink } from '@/lib/password-links';

export async function POST(request: Request, ctx: ExecutionContext) {
  const parsed = await readJsonRecord(request);
  if (!parsed.ok) return parsed.response;
  const email = normalizeEmail(parsed.value.email);
  const ipLimit = await enforceRateLimit(request, 'admin-forgot-ip', 'all', 20);
  const limit = await enforceRateLimit(request, 'admin-forgot', email || 'invalid', 3);
  if (!ipLimit && !limit && allowedAdminEmail(email))
    ctx.waitUntil(sendPasswordLink(email).catch(() => console.error('Password recovery email failed.')));
  return Response.json({ ok: true, message: 'If the account exists, a reset link will be sent to its email.' },
    { headers: { 'Cache-Control': 'no-store' } });
}
