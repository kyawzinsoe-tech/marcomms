const {test,afterEach,mock}=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose'),bcrypt=require('bcryptjs');
const User=require('../models/User'),Session=require('../models/Session'),Reset=require('../models/PasswordReset'),Attempt=require('../models/AuthAttempt');
const mail=require('../services/passwordResetEmail'),c=require('../controllers/emailPasswordResetController'),S=require('../utils/adminSecurity');
const before={...process.env};
afterEach(()=>{mock.restoreAll();for(const k of ['PASSWORD_RESET_EMAIL_ENABLED','PASSWORD_RESET_ORIGIN','ALLOWED_ORIGINS','AUTH_EMAIL_FROM','AUTH_EMAIL_PROVIDER','RESEND_API_KEY']){if(before[k]===undefined)delete process.env[k];else process.env[k]=before[k];}});
const config=()=>({PASSWORD_RESET_EMAIL_ENABLED:'true',PASSWORD_RESET_ORIGIN:'https://portal.example.test',ALLOWED_ORIGINS:'https://portal.example.test',AUTH_EMAIL_FROM:'security@example.test',AUTH_EMAIL_PROVIDER:'resend',RESEND_API_KEY:'test-only'});
const res=()=>({statusCode:200,status(n){this.statusCode=n;return this;},json(data){this.body=data;return this;},cookie(){this.cleared=true;}});
test('email configuration fails closed for disabled delivery and hostile reset origins',()=>{
 const env=config();assert.equal(mail.configuration(env).provider,'resend');
 for(const bad of [{...env,PASSWORD_RESET_EMAIL_ENABLED:'false'},{...env,PASSWORD_RESET_ORIGIN:'https://evil.test'},{...env,PASSWORD_RESET_ORIGIN:'http://portal.example.test'},{...env,PASSWORD_RESET_ORIGIN:'https://portal.example.test/path'},{...env,AUTH_EMAIL_FROM:'bad\r\nBcc:test@example.test'},{...env,RESEND_API_KEY:''}])assert.throws(()=>mail.configuration(bad));
});
test('disabled service reports global availability before any account lookup',()=>{mock.method(User,'findOne',()=>assert.fail('lookup'));const r=res();c.request({body:{email:'any@example.test'}},r);assert.equal(r.statusCode,503);});
test('request acknowledges before lookup and returns identical message for any account',()=>{
 mock.method(mail,'configuration',()=>({}));const tasks=[];mock.method(global,'setImmediate',fn=>tasks.push(fn));mock.method(User,'findOne',()=>assert.fail('synchronous lookup'));
 const a=res(),b=res();c.request({body:{email:'known@example.test'}},a);c.request({body:{email:'unknown@example.test'}},b);assert.equal(a.statusCode,202);assert.deepEqual(a.body,b.body);assert.equal(tasks.length,2);
});
test('delivery stores only digest, binds account/version and uses fixed origin fragment',async()=>{
 mock.method(User,'findOne',()=>({select:async()=>({_id:'u1',email:'admin@example.test',role:'super_admin',credentialVersion:2})}));
 mock.method(Attempt,'findOneAndUpdate',async()=>({count:1}));let stored;
 mock.method(Reset,'findOneAndUpdate',async(filter,update)=>{assert.equal(filter._id,'u1');assert.ok(filter.requestedAt.$lte);stored=update.$set;});
 mock.method(mail,'send',async({to,token})=>{assert.equal(to,'admin@example.test');assert.equal(stored.tokenHash,S.digest(token));assert.equal(stored.credentialVersion,2);assert.equal(stored.expiresAt-stored.requestedAt,15*60000);assert.equal(JSON.stringify(stored).includes(token),false);});
 await c.deliver('admin@example.test');
});
test('unknown/nonprivileged accounts and email limits never send',async()=>{
 mock.method(mail,'send',()=>assert.fail('sent'));mock.method(User,'findOne',()=>({select:async()=>null}));await c.deliver('absent@example.test');
 mock.method(User,'findOne',()=>({select:async()=>({_id:'u1',role:'viewer'})}));await c.deliver('viewer@example.test');
 mock.method(User,'findOne',()=>({select:async()=>({_id:'u1',role:'admin'})}));mock.method(Attempt,'findOneAndUpdate',async()=>({count:4}));await c.deliver('admin@example.test');
});
test('delivery failure invalidates only the corresponding link',async()=>{
 mock.method(User,'findOne',()=>({select:async()=>({_id:'u1',email:'admin@example.test',role:'admin'})}));mock.method(Attempt,'findOneAndUpdate',async()=>({count:1}));let hash;
 mock.method(Reset,'findOneAndUpdate',async(filter,update)=>{hash=update.$set.tokenHash;});mock.method(mail,'send',async()=>{throw new Error('provider failure');});
 let removed=false;mock.method(Reset,'deleteOne',async filter=>{assert.deepEqual(filter,{_id:'u1',tokenHash:hash});removed=true;});await c.deliver('admin@example.test');assert.ok(removed);
});
test('email sends token only in fragment and never returns provider error payloads',async()=>{
 Object.assign(process.env,config());const token=S.random();mock.method(global,'fetch',async(url,init)=>{assert.equal(url,'https://api.resend.com/emails');const body=JSON.parse(init.body);assert.ok(body.text.includes(`https://portal.example.test/#reset-password=${token}`));assert.equal(body.to[0],'admin@example.test');return {ok:false,text:()=>assert.fail('unsafe provider response read')};});
 await assert.rejects(mail.send({to:'admin@example.test',token}),/EmailDeliveryFailed/);
});
test('expired or missing token never changes a password',async()=>{
 mock.method(Reset,'findOne',async filter=>{assert.ok(filter.expiresAt.$gt);return null;});mock.method(User,'updateOne',()=>assert.fail('password change'));
 const r=res();await c.confirm({body:{resetToken:S.random(),password:'A new strong password!'}},r,e=>{throw e;});assert.equal(r.statusCode,400);
});
test('confirmation atomically consumes link and revokes sessions; never grants MFA or login',async()=>{
 const token=S.random(),tx={withTransaction:async fn=>fn(),endSession:async()=>{}};let consumed=false,revoked=false;
 mock.method(Reset,'findOne',async()=>({_id:'u1'}));mock.method(mongoose,'startSession',async()=>tx);
 mock.method(Reset,'findOneAndDelete',async(filter,options)=>{assert.equal(filter.tokenHash,S.digest(token));assert.equal(options.session,tx);if(consumed)return null;consumed=true;return {_id:'u1',credentialVersion:0};});
 mock.method(User,'findById',()=>({session:async selected=>{assert.equal(selected,tx);return {_id:'u1',role:'super_admin',credentialVersion:0};}}));
 mock.method(User,'updateOne',async(filter,update,options)=>{assert.deepEqual(filter.$or,[{credentialVersion:0},{credentialVersion:{$exists:false}}]);assert.equal(update.$inc.credentialVersion,1);assert.equal(await bcrypt.compare('A new strong password!',update.$set.password),true);assert.equal(options.session,tx);return {modifiedCount:1};});
 mock.method(Session,'updateMany',async(filter,update,options)=>{assert.equal(options.session,tx);assert.equal(update.$set.status,'revoked');revoked=true;});
 const r=res();await c.confirm({body:{resetToken:token,password:'A new strong password!'}},r,e=>{throw e;});assert.ok(consumed&&revoked&&r.cleared);assert.equal(r.statusCode,200);assert.equal(r.body.user,undefined);
 const again=res();await c.confirm({body:{resetToken:token,password:'Another strong password!'}},again,e=>{throw e;});assert.equal(again.statusCode,400);
});
test('changed credentials invalidate an outstanding link',async()=>{
 const tx={withTransaction:async fn=>fn(),endSession:async()=>{}};
 mock.method(Reset,'findOne',async()=>({_id:'u1'}));mock.method(mongoose,'startSession',async()=>tx);mock.method(Reset,'findOneAndDelete',async()=>({_id:'u1',credentialVersion:1}));mock.method(User,'findById',()=>({session:async()=>({_id:'u1',role:'admin',credentialVersion:2})}));mock.method(User,'updateOne',()=>assert.fail('stale link'));
 const r=res();await c.confirm({body:{resetToken:S.random(),password:'A new strong password!'}},r,e=>{throw e;});assert.equal(r.statusCode,400);
});
test('pending staff invitation activates a password once without issuing a login session',async()=>{
 const token=S.random(),tx={withTransaction:async fn=>fn(),endSession:async()=>{}};
 mock.method(Reset,'findOne',async()=>({_id:'staff'}));mock.method(mongoose,'startSession',async()=>tx);
 mock.method(Reset,'findOneAndDelete',async()=>({_id:'staff',credentialVersion:0,purpose:'invitation'}));
 mock.method(User,'findById',()=>({session:async()=>({_id:'staff',role:'viewer',invitationPending:true,authSource:'local',credentialVersion:0})}));
 let activated=false;
 mock.method(User,'updateOne',async(filter,update)=>{assert.equal(update.$set.invitationPending,false);assert.equal(await bcrypt.compare('Fixture strong password!',update.$set.password),true);activated=true;return {modifiedCount:1};});
 mock.method(Session,'updateMany',async()=>({}));
 const r=res();await c.confirm({body:{resetToken:token,password:'Fixture strong password!'}},r,error=>{throw error;});assert.ok(activated);assert.equal(r.body.user,undefined);assert.equal(r.statusCode,200);
});
test('local email confirmation cannot change a Cloudflare Admin password',async()=>{
 const tx={withTransaction:async fn=>fn(),endSession:async()=>{}};
 mock.method(Reset,'findOne',async()=>({_id:'admin'}));mock.method(mongoose,'startSession',async()=>tx);
 mock.method(Reset,'findOneAndDelete',async()=>({_id:'admin',credentialVersion:0,purpose:'invitation'}));
 mock.method(User,'findById',()=>({session:async()=>({_id:'admin',role:'admin',authSource:'cloudflare',credentialVersion:0})}));
 mock.method(User,'updateOne',()=>assert.fail('Cloudflare password must stay in D1'));
 const r=res();await c.confirm({body:{resetToken:S.random(),password:'Fixture strong password!'}},r,error=>{throw error;});assert.equal(r.statusCode,400);
});
