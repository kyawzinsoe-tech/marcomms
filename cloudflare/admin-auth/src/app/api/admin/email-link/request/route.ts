import {readJsonRecord} from '@/lib/json-request';
import {normalizeEmail,enforceRateLimit} from '@/lib/rsvp-server';
import {allowedAdminEmail} from '@/lib/password-links';
import {sendAdminSignInLink} from '@/lib/email-sign-in';
import {verifyTurnstile} from '@/lib/turnstile';
export async function POST(request:Request,ctx:ExecutionContext){
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
 const verification=await verifyTurnstile(request,parsed.value.turnstileToken,'admin_login');if(!verification.ok)return Response.json({error:verification.error},{status:verification.status});
 const email=normalizeEmail(parsed.value.email);
 const ipLimit=await enforceRateLimit(request,'email-login-ip','all',20,600000,900000);
 const emailLimit=await enforceRateLimit(request,'email-login-account',email||'invalid',3,600000,900000);
 if(!ipLimit&&!emailLimit&&allowedAdminEmail(email))ctx.waitUntil(sendAdminSignInLink(email).catch(()=>console.error('Sign-in email delivery failed.')));
 return Response.json({message:'If this account is invited and active, a one-time sign-in link will arrive at its email. Check your inbox and spam folder.'},{status:202,headers:{'Cache-Control':'no-store'}});
}
