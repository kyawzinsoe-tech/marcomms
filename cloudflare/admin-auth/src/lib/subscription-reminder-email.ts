import {env} from 'cloudflare:workers';
import {secureSecretMatch,requireAdmin,enforceRateLimit} from './rsvp-server';
import {readJsonRecord} from './json-request';
export async function subscriptionReminderEmail(request:Request,scheduled=false){
 if(!env.PORTAL_BRIDGE_SECRET||env.PORTAL_BRIDGE_SECRET.length<32||!await secureSecretMatch(request.headers.get('authorization')||'',`Bearer ${env.PORTAL_BRIDGE_SECRET}`))return Response.json({error:'Unauthorized'},{status:401});
 const actor=scheduled?null:await requireAdmin(request);if(!scheduled&&!actor)return Response.json({error:'Admin sign-in is required.'},{status:403});
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
 const {to,product,tool,expiry,days}=parsed.value;
 if(!Array.isArray(to)||to.length<1||to.length>2||to.some(email=>typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||typeof product!=='string'||!product.trim()||product.length>120||typeof tool!=='string'||tool.length>120||typeof expiry!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(expiry)||typeof days!=='number'||!Number.isFinite(days))return Response.json({error:'Invalid reminder.'},{status:400});
 if(await enforceRateLimit(request,'renewal-mail-actor',actor?.email||'scheduled-renewal-service',scheduled?100:20,600000,900000))return Response.json({error:'Wait before sending another reminder.'},{status:429});
 if(!env.EMAIL||!env.ADMIN_EMAIL_FROM)return Response.json({error:'Email service is not configured.'},{status:503});
 try{
  const result=await env.EMAIL.send({from:env.ADMIN_EMAIL_FROM,to,subject:`Subscription Renewal Reminder — ${product}`,text:`KBZ Marcomms — Renewal reminder\n\nSubscription: ${product}\nTool: ${tool}\nRenewal date: ${expiry}\n${days<0?`Overdue by ${Math.abs(days)} days`:`Due in ${days} days`}\n\nReview the subscription in the Portal:\n${new URL(env.APP_ORIGIN).origin}/#subscriptions\n\n${scheduled?'Automatic daily renewal reminder.':'This reminder was requested by a Portal administrator.'}`});
  return Response.json({ok:true,status:'accepted',messageId:result?.messageId||null});
 }catch{return Response.json({error:'Email provider did not accept the reminder.'},{status:503});}
}
