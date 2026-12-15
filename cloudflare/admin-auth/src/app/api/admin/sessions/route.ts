import { getDb } from '@/db';
import { requireAdmin } from '@/lib/rsvp-server';

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin || admin.role !== 'super_admin')
    return Response.json({ error: 'Super Admin access is required.' }, { status: 403 });

  const now = Date.now();
  const [active, history] = await Promise.all([
    getDb()
      .prepare(
        `SELECT email,device_type AS deviceType,browser,operating_system AS operatingSystem,created_at AS signedInAt,last_seen_at AS lastSeenAt
         FROM admin_sessions WHERE expires_at>? ORDER BY last_seen_at DESC`,
      )
      .bind(now)
      .all(),
    getDb()
      .prepare(
        `SELECT email,device_type AS deviceType,browser,operating_system AS operatingSystem,created_at AS signedInAt
         FROM admin_login_events ORDER BY created_at DESC LIMIT 100`,
      )
      .all(),
  ]);
  return Response.json(
    { active: active.results, history: history.results },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
