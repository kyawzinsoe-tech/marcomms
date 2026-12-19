const {test,afterEach,mock}=require('node:test');
const assert=require('node:assert/strict');
const Reset=require('../models/PasswordReset');
const service=require('../services/accountInvitation');
const S=require('../utils/adminSecurity');
const before={...process.env};
afterEach(()=>{mock.restoreAll();for(const key of ['ADMIN_AUTH_PROVIDER','CLOUDFLARE_AUTH_URL','CLOUDFLARE_AUTH_BRIDGE_SECRET']){if(before[key]===undefined)delete process.env[key];else process.env[key]=before[key];}});
function configure(){process.env.ADMIN_AUTH_PROVIDER='cloudflare';process.env.CLOUDFLARE_AUTH_URL='https://portal.example.test/api/admin/internal/portal-session';process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET='test-only-bridge-value-32-characters';}
const req={headers:{cookie:'unrelated=discard; __Host-marcomm_admin_session=test-only-session'},body:{invitationCode:'000000'}};
test('staff invitation uses a one-time hashed grant and private authenticated delivery',async()=>{
 configure();let grant;
 mock.method(Reset,'findOneAndUpdate',async(filter,update)=>{grant=update.$set;assert.equal(filter._id,'staff');});
 mock.method(global,'fetch',async(url,options)=>{assert.equal(url.pathname,'/api/admin/internal/portal-invitation');assert.equal(options.headers.Cookie,'__Host-marcomm_admin_session=test-only-session');const body=JSON.parse(options.body);assert.equal(body.kind,'staff');assert.equal(body.email,'fixture@kbzbank.com');assert.equal(grant.tokenHash,S.digest(body.token));assert.equal(grant.purpose,'invitation');assert.ok(grant.expiresAt-Date.now()<=15*60000);assert.equal(JSON.stringify(grant).includes(body.token),false);return {ok:true};});
 assert.deepEqual(await service.send(req,{_id:'staff',email:'fixture@kbzbank.com',role:'head_brand'}),{sent:true});
});
test('Admin invitation preserves fresh MFA verification and never creates a Mongo password grant',async()=>{
 configure();mock.method(Reset,'findOneAndUpdate',()=>assert.fail('local Admin grant'));
 mock.method(global,'fetch',async(url,options)=>{const body=JSON.parse(options.body);assert.equal(body.kind,'admin');assert.equal(body.code,'000000');assert.equal(body.role,'admin');assert.equal(body.token,undefined);return {ok:true};});
 assert.equal((await service.send(req,{_id:'admin',email:'fixture@kbzbank.com',role:'admin'})).sent,true);
});
test('failed invitation delivery invalidates only its own grant and reports failure',async()=>{
 configure();let grant,removed;
 mock.method(Reset,'findOneAndUpdate',async(filter,update)=>{grant=update.$set;});
 mock.method(global,'fetch',async()=>({ok:false}));
 mock.method(Reset,'deleteOne',async filter=>{removed=filter;});
 const result=await service.send(req,{_id:'staff',email:'fixture@kbzbank.com',role:'viewer'});
 assert.equal(result.sent,false);assert.deepEqual(removed,{_id:'staff',tokenHash:grant.tokenHash});
});
