import {env} from 'cloudflare:workers';
import {secureSecretMatch,requireAdmin,enforceRateLimit} from './rsvp-server';
import {readJsonRecord} from './json-request';
export async function agencyInvitationEmail(request:Request){
 if(!env.PORTAL_BRIDGE_SECRET||env.PORTAL_BRIDGE_SECRET.length<32||!await secureSecretMatch(request.headers.get('authorization')||'',`Bearer ${env.PORTAL_BRIDGE_SECRET}`))return Response.json({error:'Unauthorized'},{status:401});
 const actor=await requireAdmin(request);if(!actor||actor.role!=='super_admin')return Response.json({error:'Super Admin sign-in is required.'},{status:403});
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
 const {email,token,brand}=parsed.value;
 if(typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||!['kbz_bank','kbz_pay'].includes(String(brand)))return Response.json({error:'Invalid invitation.'},{status:400});
 if(await enforceRateLimit(request,'agency-mail-recipient',email,3,600000,900000)||await enforceRateLimit(request,'agency-mail-actor',actor.email,30,600000,900000))return Response.json({error:'Wait before sending another invitation.',code:'RATE_LIMITED'},{status:429});
 if(!env.EMAIL||!env.ADMIN_EMAIL_FROM)return Response.json({error:'Email service is not configured.',code:'EMAIL_UNAVAILABLE'},{status:503});
 try{
 const result=await env.EMAIL.send({from:env.ADMIN_EMAIL_FROM,to:email,subject:`${brand==='kbz_bank'?'KBZ Bank':'KBZPay'} Brand Identity: agency invitation`,text:'You have been invited to view and download '+(brand==='kbz_bank'?'KBZ Bank':'KBZPay')+' Brand Identity resources.\n\nSet your own agency password using this private, single-use link within 72 hours:\n\n'+new URL(env.APP_ORIGIN).origin+'/agency/'+(brand==='kbz_bank'?'bank':'pay')+'#invite='+token+'\n\nDo not forward this link. Your agency account can only access the assigned brand. If you did not expect this invitation, contact the Portal administrator.'});
 return Response.json({ok:true,status:'accepted',messageId:result?.messageId||null});
 }catch(error){const raw=error&&typeof error==='object'&&'code' in error?String(error.code):'';const code=/^E_[A-Z_]+$/.test(raw)?raw:'EMAIL_SEND_FAILED';console.error('Agency invitation email failed',{code});return Response.json({error:'Email provider did not accept this invitation.',code},{status:503});}
}
