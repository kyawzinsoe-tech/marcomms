const {test}=require('node:test');const assert=require('node:assert/strict');const {sendReminderEmail}=require('../services/emailService');
test('Cloudflare sends both recipients with admin session and refuses an unaccepted response',async()=>{
 const keys=['ADMIN_AUTH_PROVIDER','CLOUDFLARE_AUTH_URL','CLOUDFLARE_AUTH_BRIDGE_SECRET'];const prior=Object.fromEntries(keys.map(key=>[key,process.env[key]]));const oldFetch=global.fetch;let payload,cookie;
 Object.assign(process.env,{ADMIN_AUTH_PROVIDER:'cloudflare',CLOUDFLARE_AUTH_URL:'https://portal.example.com/api/admin/internal/portal-session',CLOUDFLARE_AUTH_BRIDGE_SECRET:'test-only-bridge-secret-32-characters'});
 global.fetch=async(url,options)=>{assert.equal(new URL(url).pathname,'/api/admin/internal/subscription-reminder-email');payload=JSON.parse(options.body);cookie=options.headers.Cookie;return{ok:true,json:async()=>({ok:true,status:'accepted',messageId:'test-id'})}};
 try{
  const result=await sendReminderEmail({to:['ONE@example.com','two@example.com'],product:'Example',tool:'Design',expiry:'2027-01-20',days:5,request:{headers:{cookie:'unrelated=secret; __Host-marcomm_admin_session=test-session'}}});
  assert.deepEqual(payload.to,['one@example.com','two@example.com']);assert.equal(cookie,'__Host-marcomm_admin_session=test-session');assert.equal(result.provider,'cloudflare-email');
  global.fetch=async()=>({ok:false,status:503,json:async()=>({error:'Email unavailable'})});
  await assert.rejects(()=>sendReminderEmail({to:'one@example.com',product:'Test'}),/Email unavailable/);
 }finally{global.fetch=oldFetch;for(const key of keys){if(prior[key]===undefined)delete process.env[key];else process.env[key]=prior[key]}}
});
