import {subscriptionReminderEmail} from './lib/subscription-reminder-email';
import {agencyInvitationEmail} from './lib/agency-invitation-email';
import {portalSignInEmail} from './lib/portal-sign-in-email';
import * as emailRequest from './app/api/admin/email-link/request/route';
import * as emailConsume from './app/api/admin/email-link/consume/route';
import {getDb} from './db';
import {readCookie,sha256} from './lib/rsvp-server';
import {portalInvitation} from './lib/portal-invitation';
import {portalSession} from './lib/portal-session';
import { env } from 'cloudflare:workers';
import * as route0 from './app/api/admin/login/route';
import * as route1 from './app/api/admin/session/route';
import * as route2 from './app/api/admin/sessions/route';
import * as route3 from './app/api/admin/password/route';
import * as route4 from './app/api/admin/recover-password/route';
import * as route5 from './app/api/admin/forgot-password/route';
import * as route6 from './app/api/admin/admins/route';
import * as route7 from './app/api/admin/mfa/challenge/route';
import * as route8 from './app/api/admin/mfa/reset/route';
import * as route9 from './app/api/admin/mfa/setup/route';
import * as route10 from './app/api/admin/mfa/verify/route';
import * as route11 from './app/api/admin/passkeys/route';
import * as route12 from './app/api/admin/passkeys/remove/route';
import * as route13 from './app/api/admin/passkeys/login/options/route';
import * as route14 from './app/api/admin/passkeys/login/verify/route';
import * as route15 from './app/api/admin/passkeys/registration/options/route';
import * as recoveryRoute from './app/api/admin/mfa/recovery/route';
import * as route16 from './app/api/admin/passkeys/registration/verify/route';

const routes: Record<string, Record<string, (request: Request, ctx: ExecutionContext) => Promise<Response>>> = {
  '/api/admin/email-link/request':emailRequest,
  '/api/admin/email-link/consume':emailConsume,
  '/api/admin/login': route0,
  '/api/admin/session': route1,
  '/api/admin/sessions': route2,
  '/api/admin/password': route3,
  '/api/admin/recover-password': route4,
  '/api/admin/forgot-password': route5,
  '/api/admin/admins': route6,
  '/api/admin/mfa/challenge': route7,
  '/api/admin/mfa/reset': route8,
  '/api/admin/mfa/setup': route9,
  '/api/admin/mfa/verify': route10,
  '/api/admin/mfa/recovery': recoveryRoute,
  '/api/admin/passkeys': route11,
  '/api/admin/passkeys/remove': route12,
  '/api/admin/passkeys/login/options': route13,
  '/api/admin/passkeys/login/verify': route14,
  '/api/admin/passkeys/registration/options': route15,
  '/api/admin/passkeys/registration/verify': route16,
};

export default {
  async scheduled(_event: ScheduledController, _bindings: Cloudflare.Env, ctx: ExecutionContext) {
    ctx.waitUntil((async()=>{
      const endpoint=new URL('/api/internal/renewal-reminders',env.APP_ORIGIN);
      const response=await fetch(endpoint,{method:'POST',redirect:'error',headers:{Origin:new URL(env.APP_ORIGIN).origin,Authorization:`Bearer ${env.PORTAL_BRIDGE_SECRET}`}});
      if(!response.ok)throw new Error('Daily renewal check failed: '+response.status);
      const summary=await response.json();console.log('Daily renewal check',summary);
    })().catch(()=>console.error('Daily renewal check unavailable; review Portal reminder status.')));
    const now=Date.now();
    const days=Math.max(30,Math.min(3650,Number(env.ADMIN_AUDIT_RETENTION_DAYS)||365));
    ctx.waitUntil(getDb().batch([
      getDb().prepare('DELETE FROM admin_email_sign_in_tokens WHERE expires_at<=?').bind(now),
      getDb().prepare('DELETE FROM admin_sessions WHERE expires_at<=?').bind(now),
      getDb().prepare('DELETE FROM admin_mfa_challenges WHERE expires_at<=?').bind(now),
      getDb().prepare('DELETE FROM admin_webauthn_challenges WHERE expires_at<=?').bind(now),
      getDb().prepare('DELETE FROM admin_password_recovery_tokens WHERE expires_at<=?').bind(now-86400000),
      getDb().prepare('DELETE FROM security_rate_limits WHERE updated_at<?').bind(now-2*86400000),
      getDb().prepare('DELETE FROM admin_login_events WHERE created_at<?').bind(now-days*86400000),
      getDb().prepare('DELETE FROM audit_logs WHERE created_at<?').bind(now-days*86400000)
    ]).then(()=>{}).catch(()=>console.error('Admin retention cleanup failed.')));
  },
  async fetch(request: Request, bindings: Cloudflare.Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    let origin = '';
    try { origin = new URL(env.APP_ORIGIN).origin; } catch { /* fail closed */ }
    // The alternate hostname exposes only authenticated server-to-server routes.
    // Browser login, assets and session APIs stay on the canonical origin.
    if(url.origin!==origin){
      const bridgePath=['/api/admin/internal/portal-session','/api/admin/internal/portal-invitation','/api/admin/internal/portal-sign-in-email','/api/admin/internal/agency-invitation-email','/api/admin/internal/subscription-reminder-email','/api/admin/internal/scheduled-subscription-reminder-email'].includes(url.pathname);
      if(url.hostname!==env.PORTAL_BRIDGE_HOST||request.method!=='POST'||!bridgePath)
        return new Response('Not found.',{status:404});
    }
    if(url.pathname==='/api/admin/internal/scheduled-subscription-reminder-email'&&request.method==='POST')return subscriptionReminderEmail(request,true);
    if(url.pathname==='/api/admin/internal/subscription-reminder-email'&&request.method==='POST')return subscriptionReminderEmail(request);
    if(url.pathname==='/api/admin/internal/agency-invitation-email'&&request.method==='POST')return agencyInvitationEmail(request);
    if(url.pathname==='/api/admin/internal/portal-sign-in-email'&&request.method==='POST')return portalSignInEmail(request);
    if(url.pathname==='/api/admin/internal/portal-invitation' && request.method==='POST'){
      try{const response=await portalInvitation(request);response.headers.set('Cache-Control','no-store');return response;}catch{return Response.json({error:'Invitation unavailable.'},{status:503});}
    }
    if (url.pathname === '/api/admin/internal/portal-session' && request.method === 'POST') {
      try { const result = await portalSession(request); result.headers.set('Cache-Control','no-store');return result; }
      catch {return Response.json({error:'Authentication unavailable'},{status:503});}
    }
    if (!origin.startsWith('https://') || url.origin !== origin)
      return new Response('Invalid portal origin.', { status: 403 });
    if (!['GET','HEAD','OPTIONS'].includes(request.method) && request.headers.get('origin') !== origin)
      return Response.json({ error: 'Invalid request origin.' }, { status: 403 });
    const sessionToken=readCookie(request,'__Host-marcomm_admin_session') || readCookie(request,'marcomm_admin_mfa_challenge');
    const csrfToken=sessionToken ? await sha256(`admin-csrf:${sessionToken}`) : '';
    if (!['GET','HEAD','OPTIONS'].includes(request.method) && csrfToken && request.headers.get('x-csrf-token')!==csrfToken)
      return Response.json({error:'Refresh before continuing.'},{status:403});
    let response: Response;
    try {
      if (url.pathname === '/api/admin/csrf' && request.method === 'GET') {
        response=Response.json({csrfToken});
      } else if (url.pathname === '/api/admin/config' && request.method === 'GET') {
        response = Response.json({ emailLinkLogin:env.EMAIL_LINK_LOGIN==='true',turnstileSiteKey: env.TURNSTILE_ENFORCE === 'true' ? env.TURNSTILE_SITE_KEY || '' : null });
      } else if (url.pathname.startsWith('/api/')) {
        if(env.EMAIL_LINK_LOGIN==='true'&&['/api/admin/login','/api/admin/password','/api/admin/recover-password','/api/admin/forgot-password','/api/admin/passkeys/login/options','/api/admin/passkeys/login/verify'].includes(url.pathname))return Response.json({error:'Use your email sign-in link and authenticator.'},{status:410,headers:{'Cache-Control':'no-store'}});
        const handler = routes[url.pathname]?.[request.method];
        response = handler ? await handler(request, ctx) : Response.json({ error: 'Not found.' }, { status: 404 });
      } else if (request.method === 'GET' || request.method === 'HEAD') {
        response = await bindings.ASSETS.fetch(request);
      } else response = new Response('Method not allowed.', { status: 405 });
    } catch (error) {
      console.error('Admin request failed:', error instanceof Error ? error.name : 'unknown');
      response = Response.json({ error: 'Admin service temporarily unavailable.' }, { status: 503 });
    }
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-store');
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('X-Frame-Options', 'DENY');
    headers.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'self'; connect-src 'self' https://challenges.cloudflare.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    return new Response(response.body, { status: response.status, headers });
  }
};
