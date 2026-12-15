import {env} from 'cloudflare:workers';
import {requireAdmin,secureSecretMatch,readCookie,sha256,adminSessionCookie} from './rsvp-server';
import {getDb} from '@/db';
export async function portalSession(request:Request) {
  if (!env.PORTAL_BRIDGE_SECRET || env.PORTAL_BRIDGE_SECRET.length<32 ||
      !await secureSecretMatch(request.headers.get('authorization')||'',`Bearer ${env.PORTAL_BRIDGE_SECRET}`))
    return Response.json({error:'Unauthorized'},{status:401});
  const admin=await requireAdmin(request);
  if(!admin)return Response.json({error:'Unauthorized'},{status:401});
  const token=readCookie(request,'__Host-marcomm_admin_session');
  const csrf=await sha256(`portal-csrf:${token}`);
  if(request.headers.get('x-portal-action')==='logout'){
    if(request.headers.get('x-csrf-token')!==csrf)return Response.json({error:'Refresh before continuing.'},{status:403});
    await getDb().prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(await sha256(token)).run();
    return Response.json({ok:true},{headers:{'Set-Cookie':adminSessionCookie('',0)}});
  }
  const now=Date.now();
  const refreshed=await getDb().prepare('UPDATE admin_sessions SET expires_at=MIN(?,created_at+28800000),last_seen_at=? WHERE token_hash=? AND expires_at>? RETURNING expires_at AS expiresAt').bind(now+1800000,now,await sha256(token),now).first<{expiresAt:number}>();
  if(!refreshed)return Response.json({error:'Unauthorized'},{status:401});
  return Response.json({cookieMaxAge:Math.max(0,Math.floor((refreshed.expiresAt-now)/1000)),email:admin.email,role:admin.role,scope:admin.scope,csrfToken:csrf});
}
