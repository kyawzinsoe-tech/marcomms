import {build} from 'esbuild';import {test} from 'node:test';import assert from 'node:assert/strict';
const modules={
 'cloudflare:workers':`export const env={PORTAL_BRIDGE_SECRET:'fixture-bridge-value-32-characters',ADMIN_EMAIL_FROM:'security@example.test',APP_ORIGIN:'https://portal.example.test',EMAIL:{send:async m=>{globalThis.fixture.mail=m;if(globalThis.fixture.fail)throw Object.assign(Error('provider'),{code:'E_SENDER_DOMAIN_NOT_AVAILABLE'});return {messageId:'fixture-id'};}}};`,
 './rsvp-server':`export const secureSecretMatch=async a=>a==='Bearer fixture-bridge-value-32-characters';export const requireAdmin=async()=>globalThis.fixture.actor;export const enforceRateLimit=async()=>globalThis.fixture.limited;`,
 './json-request':`export const readJsonRecord=async r=>({ok:true,value:await r.json()});`
};
const result=await build({entryPoints:['src/lib/agency-invitation-email.ts'],bundle:true,write:false,format:'esm',platform:'node',plugins:[{name:'fixtures',setup(b){b.onResolve({filter:/.*/},a=>modules[a.path]?{path:a.path,namespace:'fixtures'}:undefined);b.onLoad({filter:/.*/,namespace:'fixtures'},a=>({contents:modules[a.path],loader:'js'}));}}]});
const {agencyInvitationEmail:send}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const token='a'.repeat(43),body={email:'agency@example.test',brand:'kbz_bank',token};
const req=(body,auth='Bearer fixture-bridge-value-32-characters')=>new Request('https://portal.example.test/api/admin/internal/agency-invitation-email',{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(body)});
const setup=(extra={})=>globalThis.fixture={actor:{email:'owner@example.test',role:'super_admin'},...extra};
test('requires private bridge and Super Admin',async()=>{setup();assert.equal((await send(req(body,'wrong'))).status,401);setup({actor:{role:'admin'}});assert.equal((await send(req(body))).status,403);});
test('allows external agency contacts with only a fixed origin and assigned Bank/Pay setup path',async()=>{const f=setup();const r=await send(req(body));assert.equal((await r.json()).status,'accepted');assert.ok(f.mail.text.includes('https://portal.example.test/agency/bank#invite='+token));assert.equal(f.mail.to,body.email);});
test('invalid brand and token cannot send; provider failure is explicit',async()=>{let f=setup();assert.equal((await send(req({...body,brand:'other'}))).status,400);assert.equal(f.mail,undefined);setup({fail:true});const r=await send(req(body));assert.equal(r.status,503);assert.equal((await r.json()).code,'E_SENDER_DOMAIN_NOT_AVAILABLE');});
