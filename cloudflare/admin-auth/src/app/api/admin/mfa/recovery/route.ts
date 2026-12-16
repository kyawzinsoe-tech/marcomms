import {getDb} from '@/db';
import {readJsonRecord} from '@/lib/json-request';
import {requireAdmin,enforceRateLimit,readCookie,sha256,ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS} from '@/lib/rsvp-server';
import {verifyAdminTotpStepUp} from '@/lib/admin-webauthn';
import {generateRecoveryCodes} from '@/lib/admin-mfa';

const liveSessionGuard='EXISTS (SELECT 1 FROM admin_sessions s JOIN admins a ON a.email=s.email WHERE s.token_hash=? AND s.email=? AND s.expires_at>? AND s.created_at>? AND s.mfa_verified_at IS NOT NULL AND a.active=1 AND a.mfa_enabled_at IS NOT NULL AND a.auth_version=s.auth_version)';
export async function POST(request:Request){
 const actor=await requireAdmin(request);
 if(!actor)return Response.json({error:'Admin sign-in required.'},{status:401});
 if(await enforceRateLimit(request,'admin-recovery-replace',actor.email,5))return Response.json({error:'Too many attempts. Try again later.'},{status:429});
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
 if(typeof parsed.value.code!=='string'||!await verifyAdminTotpStepUp(actor.email,parsed.value.code.trim()))return Response.json({error:'A fresh authenticator code is required.'},{status:401});
 const token=readCookie(request,'__Host-marcomm_admin_session');if(!token)return Response.json({error:'Sign in again.'},{status:401});
 const now=Date.now(),guard=[await sha256(token),actor.email,now,now-ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS];
 const {codes,hashes}=await generateRecoveryCodes(actor.email),db=getDb();
 const results=await db.batch([
  db.prepare(`DELETE FROM admin_mfa_recovery_codes WHERE email=? AND ${liveSessionGuard}`).bind(actor.email,...guard),
  ...hashes.map(hash=>db.prepare(`INSERT INTO admin_mfa_recovery_codes (email,code_hash,created_at) SELECT ?,?,? WHERE ${liveSessionGuard}`).bind(actor.email,hash,now,...guard)),
  db.prepare(`INSERT INTO audit_logs(actor_email,action,target_type,target_id,detail,created_at) SELECT ?,'admin.mfa.recovery_replaced','admin',?,'Old recovery codes invalidated; new codes issued.',? WHERE ${liveSessionGuard}`).bind(actor.email,actor.email,now,...guard)
 ]);
 if(results.slice(1,1+hashes.length).some(result=>result.meta.changes!==1))return Response.json({error:'Your session changed. Sign in again before replacing recovery codes.'},{status:409});
 return Response.json({recoveryCodes:codes,message:'Old recovery codes are invalid. Save these new codes now; each works once.'},{headers:{'Cache-Control':'no-store'}});
}
