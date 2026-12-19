import {readJsonRecord} from './json-request';
import {getDb} from '@/db';
import {env} from 'cloudflare:workers';
import {secureSecretMatch,requireAdmin,enforceRateLimit} from './rsvp-server';
import {allowedAdminEmail} from './password-links';
import {POST as inviteAdmin} from '../app/api/admin/admins/route';
export async function portalInvitation(request:Request){
 if(!env.PORTAL_BRIDGE_SECRET || env.PORTAL_BRIDGE_SECRET.length<32 || !await secureSecretMatch(request.headers.get('authorization')||'',`Bearer ${env.PORTAL_BRIDGE_SECRET}`))return Response.json({error:'Unauthorized'},{status:401});
 const actor=await requireAdmin(request);
 if(!actor)return Response.json({error:'Sign in again.'},{status:401});
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
 const body=parsed.value;
 if(body.kind==='admin'){
 const existing=await getDb().prepare('SELECT role FROM admins WHERE email=? AND active=1').bind(String(body.email||'')).first<{role:string}>();
 if(existing&&existing.role!==body.role)return Response.json({error:'Admin roles do not match. Review account permissions.'},{status:409});
 return inviteAdmin(new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify({email:body.email,role:body.role,scope:'portal',code:body.code,action:existing?'reset':'create'})}));
 }
 if(!['admin','super_admin'].includes(actor.role)||body.kind!=='staff'||typeof body.email!=='string'||!allowedAdminEmail(body.email)||typeof body.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(body.token))return Response.json({error:'Invalid invitation.'},{status:400});
 if(await enforceRateLimit(request,'portal-staff-invitation',actor.email,20))return Response.json({error:'Wait before sending more invitations.'},{status:429});
 if(!env.EMAIL || !env.ADMIN_EMAIL_FROM)return Response.json({error:'Invitation email unavailable.'},{status:503});
 try{
 await env.EMAIL.send({from:env.ADMIN_EMAIL_FROM,to:body.email,subject:'Creative Hub: set your account password',text:'You have been invited to Creative Hub. Set your own password using this one-time link within 15 minutes:\n\n'+new URL(env.APP_ORIGIN).origin+'/#reset-password='+body.token+'\n\nDo not forward this link. If you did not expect this invitation, contact your Portal administrator.'});
 return Response.json({ok:true});
 }catch{return Response.json({error:'Invitation email was not sent.'},{status:503});}
}
