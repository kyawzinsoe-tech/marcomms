import {createAdminPasskeyAuthenticationOptions} from '@/lib/admin-webauthn';
import {readJsonRecord} from '@/lib/json-request';
import {normalizeEmail,isEmail,enforceRateLimit} from '@/lib/rsvp-server';
import {verifyTurnstile} from '@/lib/turnstile';
export async function POST(request:Request){
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
 const email=normalizeEmail(parsed.value.email);
 const turnstile=await verifyTurnstile(request,parsed.value.turnstileToken,'admin_login');
 if(!turnstile.ok)return Response.json({error:turnstile.error},{status:turnstile.status});
 if(!isEmail(email))return Response.json({error:'Unable to verify sign-in details.'},{status:401});
 if(await enforceRateLimit(request,'admin-passkey-login-ip','all',100)||await enforceRateLimit(request,'admin-passkey-options',email,10))return Response.json({error:'Too many attempts. Try again later.'},{status:429});
 // Discoverable credentials avoid exposing whether an email owns a passkey.
 // Identity, RP, signature, UV and credential version are checked on verification.
 try{
  const result=await createAdminPasskeyAuthenticationOptions(request,email,[]);
  return Response.json({options:result.options},{headers:{'Set-Cookie':result.cookie,'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Passkey sign-in is unavailable on this origin. Use your password.'},{status:503});}
}
