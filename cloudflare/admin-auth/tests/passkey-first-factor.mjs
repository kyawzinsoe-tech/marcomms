import {build} from 'esbuild';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const modules={
 '@/db':`export const getDb=()=>globalThis.passkeyTest.db;`,
 '@/lib/json-request':`export const readJsonRecord=async request=>({ok:true,value:await request.json()});`,
 '@/lib/rsvp-server':`export const normalizeEmail=v=>String(v||'').trim().toLowerCase();export const isEmail=v=>v.includes('@');export const enforceRateLimit=async()=>globalThis.passkeyTest.limited;export const audit=async()=>{};`,
 '@/lib/admin-mfa':`export const issueAdminMfaChallenge=async(...args)=>{globalThis.passkeyTest.issued=args;return 'fixture-mfa';};export const adminMfaChallengeCookie=token=>'marcomm_admin_mfa_challenge='+token+'; HttpOnly; Secure; SameSite=Strict';`,
 '@/lib/turnstile':`export const verifyTurnstile=async()=>({ok:true});`,
 '@/lib/admin-webauthn':`export const readAdminWebAuthnChallenge=async()=>globalThis.passkeyTest.challenge;export const consumeAdminWebAuthnChallenge=async()=>globalThis.passkeyTest.consume;export const getAdminWebAuthnConfig=()=>({rpId:'example.test'});export const legacyAdminWebAuthnRpId=()=> 'example.test';export const publicKeyFromStorage=()=>new Uint8Array([1]);export const isCredentialResponse=value=>value?.type==='public-key';export const verifyAdminPasskeyAuthentication=async()=>globalThis.passkeyTest.signature;export const clearAdminWebAuthnCookie=()=> 'marcomm_admin_webauthn_challenge=; Max-Age=0';export const createAdminPasskeyAuthenticationOptions=async(request,email,credentials)=>{globalThis.passkeyTest.optionsCredentials=credentials;return {options:{challenge:'fixture',allowCredentials:credentials,userVerification:'required'},cookie:'fixture-challenge'};};`
};
async function route(name){
 const result=await build({entryPoints:[`src/app/api/admin/passkeys/login/${name}/route.ts`],bundle:true,write:false,format:'esm',platform:'node',plugins:[{name:'isolated-fixtures',setup(b){b.onResolve({filter:/^@\//},args=>({path:args.path,namespace:'fixtures'}));b.onLoad({filter:/.*/,namespace:'fixtures'},args=>({contents:modules[args.path],loader:'js'}));}}]});
 return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
}
const verify=await route('verify'),options=await route('options');
function setup(overrides={}){globalThis.passkeyTest={limited:false,challenge:{authVersion:7,challenge:'fixture'},consume:true,signature:{verified:true,authenticationInfo:{newCounter:2}},issued:null,db:{prepare:()=>({bind:()=>({first:async()=>({id:1,publicKey:'fixture',counter:1}),run:async()=>({meta:{changes:1}})})})},...overrides};return globalThis.passkeyTest;}
const request=body=>new Request('https://example.test/api/admin/passkeys/login/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const body={email:'admin@example.test',credential:{id:'fixture',type:'public-key'}};
test('verified passkey issues only an MFA challenge, never an Admin session',async()=>{const state=setup();const r=await verify.POST(request(body));assert.equal(r.status,200);assert.deepEqual(await r.json(),{mfaRequired:true});assert.deepEqual(state.issued,['admin@example.test','login',7]);assert.ok(r.headers.get('set-cookie').includes('marcomm_admin_mfa_challenge='));assert.ok(!r.headers.get('set-cookie').includes('__Host-marcomm_admin_session'));});
for(const [label,changes] of [['expired or version-invalid challenge',{challenge:null}],['invalid signature',{signature:{verified:false}}],['replayed challenge',{consume:false}],['wrong account credential',{db:{prepare:()=>({bind:()=>({first:async()=>null})})}}],['credential update race',{db:{prepare:()=>({bind:()=>({first:async()=>({id:1,publicKey:'fixture',counter:1}),run:async()=>({meta:{changes:0}})})})}}]])test('rejects '+label,async()=>{const state=setup(changes);const r=await verify.POST(request(body));assert.equal(r.status,401);assert.equal(state.issued,null);});
test('rate limits verification before issuing MFA',async()=>{const state=setup({limited:true});assert.equal((await verify.POST(request(body))).status,429);assert.equal(state.issued,null);});
test('options do not expose account credential IDs',async()=>{const state=setup();const r=await options.POST(request({email:'unknown@example.test'}));assert.equal(r.status,200);assert.deepEqual(state.optionsCredentials,[]);});
