import { getDb } from '@/db';
import {
  ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS,
  adminSessionCookie,
  readCookie,
  requireAdmin,
  sha256,
} from '@/lib/rsvp-server';

const IDLE_TIMEOUT_SECONDS = 30 * 60;
const IDLE_TIMEOUT_MS = IDLE_TIMEOUT_SECONDS * 1000;

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin)
    return Response.json(
      { error: 'Unauthorized' },
      {
        status: 401,
        headers: {
          'Set-Cookie': adminSessionCookie('', 0),
          'Cache-Control': 'no-store',
        },
      },
    );
  return Response.json(
    { ok: true, role: admin.role },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin)
    return Response.json(
      { error: 'Unauthorized' },
      {
        status: 401,
        headers: {
          'Set-Cookie': adminSessionCookie('', 0),
          'Cache-Control': 'no-store',
        },
      },
    );

  const token = readCookie(request, '__Host-marcomm_admin_session');
  if (!token) return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });

  const now = Date.now();
  const refreshed = await getDb()
    .prepare(
      `UPDATE admin_sessions
       SET expires_at=MIN(?,created_at+?),last_seen_at=?
       WHERE token_hash=? AND expires_at>? AND created_at>?
       RETURNING expires_at AS expiresAt`,
    )
    .bind(
      now + IDLE_TIMEOUT_MS,
      ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS,
      now,
      await sha256(token),
      now,
      now - ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS,
    )
    .first<{ expiresAt: number }>();

  if (!refreshed)
    return Response.json(
      { error: 'Unauthorized' },
      {
        status: 401,
        headers: {
          'Set-Cookie': adminSessionCookie('', 0),
          'Cache-Control': 'no-store',
        },
      },
    );

  const remainingSeconds = Math.max(
    0,
    Math.min(IDLE_TIMEOUT_SECONDS, Math.ceil((refreshed.expiresAt - now) / 1000)),
  );

  return Response.json(
    { ok: true },
    {
      headers: {
        'Set-Cookie': adminSessionCookie(token, remainingSeconds),
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function DELETE(request: Request) {
  const token = readCookie(request, '__Host-marcomm_admin_session');
  if (token) {
    await getDb()
      .prepare('DELETE FROM admin_sessions WHERE token_hash=?')
      .bind(await sha256(token))
      .run();
  }
  return Response.json(
    { ok: true },
    {
      headers: {
        'Set-Cookie': adminSessionCookie('', 0),
        'Cache-Control': 'no-store',
      },
    },
  );
}
