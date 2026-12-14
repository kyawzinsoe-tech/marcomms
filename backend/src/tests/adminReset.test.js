const {test,afterEach,mock}=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose'),bcrypt=require('bcryptjs');
const c=require('../controllers/adminResetController');
const User=require('../models/User'),Session=require('../models/Session'),Grant=require('../models/AdminResetGrant');
const token='0123456789abcdef'.repeat(4);
const original={...process.env};
afterEach(()=>{mock.restoreAll();for(const k of ['ADMIN_PASSWORD_RESET_TOKEN','ADMIN_PASSWORD_RESET_EMAIL','ADMIN_PASSWORD_RESET_EXPIRES_AT']){if(original[k]===undefined)delete process.env[k];else process.env[k]=original[k];}});
const config=()=>({ADMIN_PASSWORD_RESET_TOKEN:token,ADMIN_PASSWORD_RESET_EMAIL:'kyawzin.soe@kbzbank.com',ADMIN_PASSWORD_RESET_EXPIRES_AT:new Date(Date.now()+3600000).toISOString()});
const response=()=>({statusCode:200,status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;},cookie(){this.cleared=true;}});
test('operator grant fails closed for absent, wrong, expired or unbounded configuration',()=>{
 const env=config();assert.equal(c.authorized({resetToken:token},env),true);
 for(const bad of [{},{...env,ADMIN_PASSWORD_RESET_EMAIL:'another@example.test'},{...env,ADMIN_PASSWORD_RESET_TOKEN:'weak'},{...env,ADMIN_PASSWORD_RESET_EXPIRES_AT:new Date(0).toISOString()},{...env,ADMIN_PASSWORD_RESET_EXPIRES_AT:new Date(Date.now()+25*3600000).toISOString()}])assert.equal(Boolean(c.authorized({resetToken:token},bad)),false);
 assert.equal(c.authorized({resetToken:'wrong'},env),false);
});
test('invalid reset credential never queries accounts or issues a session',async()=>{
 mock.method(User,'findOne',()=>assert.fail('account lookup'));const r=response();await c.reset({body:{resetToken:'wrong',password:'Some long password!'}},r,e=>{throw e;});assert.equal(r.statusCode,401);assert.equal(r.cleared,undefined);
});
test('weak password cannot consume an authorized grant',async()=>{
 Object.assign(process.env,config());mock.method(Grant,'create',()=>assert.fail('consumed'));const r=response();await c.reset({body:{resetToken:token,password:'short'}},r,e=>{throw e;});assert.equal(r.statusCode,400);
});
test('reset stores bcrypt hash, consumes grant and revokes sessions in same transaction',async()=>{
 Object.assign(process.env,config());const tx={withTransaction:async fn=>fn(),endSession:async()=>{}};let changed=false,revoked=false;
 mock.method(mongoose,'startSession',async()=>tx);
 mock.method(User,'findOne',query=>{assert.equal(query.role,'super_admin');return {select:async()=>({_id:'u1',password:'old-hash'})};});
 mock.method(Grant,'create',async(rows,options)=>{assert.match(rows[0]._id,/^[a-f0-9]{64}$/);assert.equal(options.session,tx);});
 mock.method(User,'updateOne',async(filter,update,options)=>{assert.equal(filter.password,'old-hash');assert.equal(update.$inc.credentialVersion,1);assert.equal(options.session,tx);assert.equal(await bcrypt.compare('New private password!',update.$set.password),true);changed=true;return {modifiedCount:1};});
 mock.method(Session,'updateMany',async(filter,update,options)=>{assert.equal(filter.userId,'u1');assert.equal(update.$set.status,'revoked');assert.equal(options.session,tx);revoked=true;});
 const r=response();await c.reset({body:{resetToken:token,password:'New private password!'}},r,e=>{throw e;});assert.equal(r.statusCode,200);assert.ok(changed&&revoked&&r.cleared);assert.equal(r.body.user,undefined);assert.equal(r.body.csrfToken,undefined);
});
test('replayed grant stops before changing password',async()=>{
 Object.assign(process.env,config());const tx={withTransaction:async fn=>fn(),endSession:async()=>{}};
 mock.method(mongoose,'startSession',async()=>tx);mock.method(User,'findOne',()=>({select:async()=>({_id:'u1',password:'old'})}));
 mock.method(Grant,'create',async()=>{throw Object.assign(new Error('duplicate'),{code:11000});});mock.method(User,'updateOne',()=>assert.fail('replay changed password'));
 const r=response();await c.reset({body:{resetToken:token,password:'New private password!'}},r,e=>{throw e;});assert.equal(r.statusCode,401);
});
