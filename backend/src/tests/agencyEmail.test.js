const {test,afterEach,mock}=require('node:test'),assert=require('node:assert/strict');
const {Account}=require('../agency/models'),bridge=require('../middleware/cloudflareAdmin');
const {deliverInvitation}=require('../agency/email');
afterEach(()=>mock.restoreAll());
test('agency invitation uses the private authenticated bridge and records accepted separately from delivery',async()=>{
 mock.method(bridge,'bridgeConfiguration',()=> 'https://auth.example/api/admin/internal/portal-session');
 mock.method(globalThis,'fetch',async(url,opts)=>{assert.equal(url.pathname,'/api/admin/internal/agency-invitation-email');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Cookie,'__Host-marcomm_admin_session=fixture');assert.equal(JSON.parse(opts.body).brand,'kbz_bank');return new Response(JSON.stringify({ok:true,status:'accepted',messageId:'message-fixture'}));});
 mock.method(Account,'updateOne',async(q,change)=>{assert.equal(change.$set.deliveryStatus,'accepted');});
 const a={_id:'fixture',email:'fixture@example.com',brand:'kbz_bank'};
 assert.deepEqual(await deliverInvitation({headers:{cookie:'__Host-marcomm_admin_session=fixture; unrelated=private'}},a,'a'.repeat(43)),{status:'accepted',code:''});
});
test('provider failure is recorded and never reported as a sent invitation',async()=>{
 mock.method(bridge,'bridgeConfiguration',()=> 'https://auth.example/api/admin/internal/portal-session');
 mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({code:'E_SENDER_DOMAIN_NOT_AVAILABLE'}),{status:503}));
 mock.method(Account,'updateOne',async(q,change)=>{assert.equal(change.$set.deliveryStatus,'failed');});
 const r=await deliverInvitation({headers:{}},{_id:'fixture',email:'fixture@example.com',brand:'kbz_pay'},'a'.repeat(43));assert.equal(r.status,'failed');assert.equal(r.code,'E_SENDER_DOMAIN_NOT_AVAILABLE');
});
