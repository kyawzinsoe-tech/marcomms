import {env} from 'cloudflare:workers';
import {getDb} from '@/db';
import {randomToken,sha256} from './rsvp-server';
export async function sendAdminSignInLink(email:string){
 const db=getDb(),now=Date.now(),token=randomToken(),hash=await sha256(token);
 const result=await db.prepare(`INSERT INTO admin_email_sign_in_tokens(token_hash,email,auth_version,expires_at,created_at)
 SELECT ?,email,auth_version,?,? FROM admins WHERE email=? AND active=1 AND NOT EXISTS(SELECT 1 FROM admin_email_sign_in_tokens WHERE email=? AND created_at>?)`)
 .bind(hash,now+15*60000,now,email,email,now-60000).run();
 if(!result.meta.changes)return {sent:false};
 try{
  if(!env.EMAIL||!env.ADMIN_EMAIL_FROM)throw Error('Email unavailable');
  await env.EMAIL.send({from:env.ADMIN_EMAIL_FROM,to:email,subject:'Creative Hub: one-time sign-in link',text:'Open this link within 15 minutes to continue with your authenticator:\n\n'+new URL(env.APP_ORIGIN).origin+'/admin/email-sign-in#token='+encodeURIComponent(token)+'\n\nThis link works once. Do not forward it. Ignore this message if you did not request sign-in. No password is needed.'});
  return {sent:true};
 }catch{await db.prepare('DELETE FROM admin_email_sign_in_tokens WHERE token_hash=?').bind(hash).run();return{sent:false};}
}
