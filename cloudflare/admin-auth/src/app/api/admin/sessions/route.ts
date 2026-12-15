import {getDb} from '@/db';
import {requireAdmin,enforceRateLimit,audit} from '@/lib/rsvp-server';
import {readJsonRecord} from '@/lib/json-request';
import {verifyAdminTotpStepUp} from '@/lib/admin-webauthn';

export async function GET(request:Request) {
  const actor=await requireAdmin(request);
  if(!actor)return Response.json({error:'Sign in required.'},{status:401});
  const now=Date.now(),db=getDb();
  const scope=actor.role==='super_admin' ? '' : ' AND email=?';
  const active=db.prepare(`SELECT token_hash AS id,email,device_type AS deviceType,browser,operating_system AS operatingSystem,created_at AS signedInAt,last_seen_at AS lastSeenAt FROM admin_sessions WHERE expires_at>?${scope} ORDER BY last_seen_at DESC LIMIT 100`);
  const history=db.prepare(`SELECT email,device_type AS deviceType,browser,operating_system AS operatingSystem,created_at AS signedInAt FROM admin_login_events WHERE created_at>?${scope} ORDER BY created_at DESC LIMIT 100`);
  const [a,h]=await Promise.all([
    (actor.role==='super_admin'?active.bind(now):active.bind(now,actor.email)).all(),
    (actor.role==='super_admin'?history.bind(now-365*86400000):history.bind(now-365*86400000,actor.email)).all()
  ]);
  return Response.json({active:a.results,history:h.results},{headers:{'Cache-Control':'no-store'}});
}
export async function DELETE(request:Request) {
  const actor=await requireAdmin(request);
  if(!actor)return Response.json({error:'Sign in required.'},{status:401});
  const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
  const {id,code}=parsed.value;
  if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))return Response.json({error:'Invalid session.'},{status:400});
  if(await enforceRateLimit(request,'admin-session-revoke',actor.email,5))return Response.json({error:'Try again later.'},{status:429});
  if(typeof code!=='string'||!await verifyAdminTotpStepUp(actor.email,code))return Response.json({error:'A fresh authenticator code is required.'},{status:401});
  const result=await getDb().prepare("DELETE FROM admin_sessions WHERE token_hash=? AND (?='super_admin' OR email=?) RETURNING email").bind(id,actor.role,actor.email).first<{email:string}>();
  if(result)await audit(actor.email,'admin.session.revoked','admin',result.email,'An authorized session was revoked.');
  return Response.json({ok:true,message:'Session revoked if it was available to your account.'});
}
