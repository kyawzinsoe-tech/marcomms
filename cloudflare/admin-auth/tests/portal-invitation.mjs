import {build} from 'esbuild';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const modules={
 'cloudflare:workers':`export const env={PORTAL_BRIDGE_SECRET:'fixture-bridge-value-32-characters',ADMIN_EMAIL_FROM:'security@example.test',APP_ORIGIN:'https://portal.example.test',EMAIL:{send:async m=>{globalThis.fixture.mail=m;if(globalThis.fixture.failMail)throw Error('delivery');}}};`,
 '@/db':`export const getDb=()=>({prepare:()=>({bind:()=>({first:async()=>globalThis.fixture.existing})})});`,
 './rsvp-server':`export const secureSecretMatch=async a=>a==='Bearer fixture-bridge-value-32-characters';export const requireAdmin=async()=>globalThis.fixture.actor;export const enforceRateLimit=async()=>globalThis.fixture.limited;`,
 './password-links':`export const allowedAdminEmail=email=>email.endsWith('@kbzbank.com');`,
 './json-request':`export const readJsonRecord=async r=>({ok:true,value:await r.json()});`,
 '../app/api/admin/admins/route':`export const POST=async r=>{globalThis.fixture.delegated=await r.json();return Response.json({ok:true});};`
};
const result=await build({entryPoints:['src/lib/portal-invitation.ts'],bundle:true,write:false,format:'esm',platform:'node',plugins:[{name:'fixtures',setup(b){b.onResolve({filter:/.*/},a=>modules[a.path]?{path:a.path,namespace:'fixtures'}:undefined);b.onLoad({filter:/.*/,namespace:'fixtures'},a=>({contents:modules[a.path],loader:'js'}));}}]});
const {portalInvitation}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
function setup(extra={}){globalThis.fixture={actor:{email:'owner@kbzbank.com',role:'super_admin'},existing:null,limited:false,...extra};return globalThis.fixture;}
const token='A'.repeat(43),staff={kind:'staff',email:'fixture@kbzbank.com',token};
const req=(body,auth='Bearer fixture-bridge-value-32-characters')=>new Request('https://portal.example.test/api/admin/internal/portal-invitation',{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(body)});
test('requires private bridge and authenticated Admin',async()=>{setup();assert.equal((await portalInvitation(req({},'wrong'))).status,401);setup({actor:null});assert.equal((await portalInvitation(req({}))).status,401);});
test('staff invitations use fixed-origin one-time link',async()=>{const s=setup();assert.equal((await portalInvitation(req(staff))).status,200);assert.ok(s.mail.text.includes('https://portal.example.test/#reset-password='+token));});
test('invalid domains and grants do not send',async()=>{const s=setup();assert.equal((await portalInvitation(req({...staff,email:'fixture@elsewhere.test'}))).status,400);assert.equal((await portalInvitation(req({...staff,token:'invalid'}))).status,400);assert.equal(s.mail,undefined);});
test('limits and mail failures never report success',async()=>{setup({limited:true});assert.equal((await portalInvitation(req(staff))).status,429);setup({failMail:true});assert.equal((await portalInvitation(req(staff))).status,503);});
test('Admin invitations preserve existing fresh MFA route',async()=>{const s=setup();await portalInvitation(req({kind:'admin',email:'fixture@kbzbank.com',role:'admin',code:'000000'}));assert.deepEqual(s.delegated,{email:'fixture@kbzbank.com',role:'admin',scope:'portal',code:'000000',action:'create'});});
test('retry cannot change an existing Admin role',async()=>{const s=setup({existing:{role:'super_admin'}});assert.equal((await portalInvitation(req({kind:'admin',email:'fixture@kbzbank.com',role:'admin',code:'000000'}))).status,409);assert.equal(s.delegated,undefined);});
