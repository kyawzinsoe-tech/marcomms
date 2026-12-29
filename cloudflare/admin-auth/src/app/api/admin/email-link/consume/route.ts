import {getDb} from '@/db';
import {readJsonRecord} from '@/lib/json-request';
import {sha256,enforceRateLimit,audit} from '@/lib/rsvp-server';
import {issueAdminMfaChallenge,adminMfaChallengeCookie} from '@/lib/admin-mfa';
export async function POST(request:Request){
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
 const token=parsed.value.token;
 const deny=()=>Response.json({error:'This sign-in link is invalid, expired or already used. Request a new email.'},{status:400,headers:{'Cache-Control':'no-store'}});
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return deny();
 if(await enforceRateLimit(request,'email-consume-ip','all',20,600000,900000))return Response.json({error:'Too many attempts. Try again later.'},{status:429});
 const row=await getDb().prepare(`DELETE FROM admin_email_sign_in_tokens WHERE token_hash=? AND expires_at>? AND EXISTS(SELECT 1 FROM admins a WHERE a.email=admin_email_sign_in_tokens.email AND a.auth_version=admin_email_sign_in_tokens.auth_version AND a.active=1) RETURNING email,auth_version AS authVersion`).bind(await sha256(token),Date.now()).first<{email:string,authVersion:number}>();
 if(!row)return deny();
 const account=await getDb().prepare('SELECT mfa_enabled_at AS enabledAt,mfa_secret_encrypted AS secret FROM admins WHERE email=? AND active=1 AND auth_version=?').bind(row.email,row.authVersion).first<{enabledAt:number|null,secret:string|null}>();
 if(!account||account.enabledAt&&!account.secret)return deny();
 const purpose=account.enabledAt?'login':'setup';
 const challenge=await issueAdminMfaChallenge(row.email,purpose,row.authVersion);
 await audit(row.email,'admin.email.verified','authentication');
 return Response.json({email:row.email,mfaRequired:purpose==='login',mfaSetupRequired:purpose==='setup'},{headers:{'Set-Cookie':adminMfaChallengeCookie(challenge),'Cache-Control':'no-store'}});
}
