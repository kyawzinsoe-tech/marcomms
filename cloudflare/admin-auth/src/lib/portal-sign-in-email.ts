import {env} from 'cloudflare:workers';
import {secureSecretMatch,enforceRateLimit} from './rsvp-server';
import {allowedAdminEmail} from './password-links';
import {readJsonRecord} from './json-request';
export async function portalSignInEmail(request:Request){
 if(!env.PORTAL_BRIDGE_SECRET||env.PORTAL_BRIDGE_SECRET.length<32||!await secureSecretMatch(request.headers.get('authorization')||'',`Bearer ${env.PORTAL_BRIDGE_SECRET}`))return Response.json({error:'Unauthorized'},{status:401});
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;const {email,token}=parsed.value;
 if(typeof email!=='string'||!allowedAdminEmail(email)||typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return Response.json({error:'Invalid delivery request.'},{status:400});
 if(await enforceRateLimit(request,'portal-signin-mail-account',email,3,600000,900000)||await enforceRateLimit(request,'portal-signin-mail-global','all',100,600000,900000))return Response.json({error:'Wait before requesting another email.'},{status:429});
 if(!env.EMAIL||!env.ADMIN_EMAIL_FROM)return Response.json({error:'Email unavailable.'},{status:503});
 try{await env.EMAIL.send({from:env.ADMIN_EMAIL_FROM,to:email,subject:'Creative Hub: one-time sign-in link',text:'You have been invited to Creative Hub, or requested sign-in. Open this one-time link within 15 minutes, then complete authenticator verification:\n\n'+new URL(env.APP_ORIGIN).origin+'/#email-sign-in='+token+'\n\nNo password is needed. Do not forward this link. Ignore this email if you did not request it.'});return Response.json({ok:true});}
 catch{return Response.json({error:'Email was not sent.'},{status:503});}
}
