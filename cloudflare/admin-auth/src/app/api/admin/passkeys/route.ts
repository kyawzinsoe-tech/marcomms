import { getDb } from '@/db';
import { legacyAdminWebAuthnRpId } from '@/lib/admin-webauthn';
import { requireAdmin } from '@/lib/rsvp-server';

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin)
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const rows = await getDb()
    .prepare(
      `SELECT id,device_type AS deviceType,backed_up AS backedUp,rp_id AS rpId,
              created_at AS createdAt,last_used_at AS lastUsedAt
       FROM admin_passkeys WHERE email=? ORDER BY created_at`,
    )
    .bind(admin.email)
    .all<{
      id: number;
      deviceType: string;
      backedUp: number;
      rpId: string | null;
      createdAt: number;
      lastUsedAt: number | null;
    }>();
  return Response.json(
    { passkeys: rows.results.map((row, index) => ({ ...row, rpId: row.rpId || legacyAdminWebAuthnRpId(), label: `Passkey ${index + 1}` })) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
