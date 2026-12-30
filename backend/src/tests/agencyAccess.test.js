const {test,afterEach,mock}=require('node:test'),assert=require('node:assert/strict'),express=require('express');
const {Account,Session}=require('../agency/models'),Resource=require('../models/BrandResource');
const {brandRead,brandDownload,authenticate}=require('../agency/access');
const c=require('../controllers/brandIdentityController');
afterEach(()=>mock.restoreAll());
const id='507f1f77bcf86cd799439011';
function response(){return{code:200,status(n){this.code=n;return this;},json(data){this.data=data;return this;},send(data){this.data=data;return this;},set(){return this;}};}
function agency(brand='kbz_bank'){
 mock.method(Session,'findOne',async()=>({_id:id,accountId:id,version:0,csrf:'csrf-test',lastSeenAt:new Date()}));
 mock.method(Session,'updateOne',async()=>({}));
 mock.method(Account,'findOne',async()=>({_id:id,brand,active:true}));
 return{method:'GET',headers:{cookie:'marcomms_agency='+'a'.repeat(43)},query:{},params:{id},get(name){return this.headers[name.toLowerCase()];}};
}
async function gate(fn,req,res){let allowed=false;await fn(req,res,()=>{allowed=true;});return allowed;}
test('Bank and Pay sessions scope the catalogue to only the assigned brand',async()=>{
 for(const brand of ['kbz_bank','kbz_pay']){
  mock.restoreAll();const req=agency(brand),res=response();assert.equal(await gate(brandRead,req,res),true);assert.equal(req.brandScope,brand);
  mock.method(Resource,'find',filter=>{assert.equal(filter.brand,brand);assert.equal(filter.published,true);return{select:()=>({sort:async()=>[]})};});
  await c.list(req,res,e=>{throw e;});assert.deepEqual(res.data.resources,[]);
 }
});
test('query tampering cannot switch brands',async()=>{const req=agency();req.query.brand='kbz_pay';const res=response();assert.equal(await gate(brandRead,req,res),false);assert.equal(res.code,403);});
test('guessed cross-brand resource IDs cannot download or preview originals',async()=>{
 const req=agency(),res=response();await gate(brandDownload,req,res);
 mock.method(Resource,'findOne',filter=>{assert.equal(filter.brand,'kbz_bank');assert.equal(filter.published,true);return{select:async()=>null};});
 await c.download(req,res,e=>{throw e;});assert.equal(res.code,404);
 await c.preview(req,res,e=>{throw e;});assert.equal(res.code,404);
});
test('agency cookies do not grant Portal or Brand management access',async()=>{
 const req=agency();req.originalUrl='/api/tokens';const res=response();let called=false;
 await require('../middleware/authMiddleware').protect(req,res,()=>called=true);assert.equal(called,false);assert.equal(res.code,401);
});
test('expired or disabled agency accounts fail closed, and mutations require CSRF',async()=>{
 const req=agency(),res=response();mock.method(Account,'findOne',async()=>null);assert.equal(await gate(authenticate,req,res),false);assert.equal(res.code,401);
 mock.restoreAll();const post=agency();post.method='POST';const r=response();assert.equal(await gate(authenticate,post,r),false);assert.equal(r.code,403);
});
test('same-brand published file downloads are permitted and audited as agency viewer',async()=>{
 const req=agency('kbz_pay'),res=response();await gate(brandDownload,req,res);
 mock.method(Resource,'findOne',filter=>{assert.equal(filter.brand,'kbz_pay');return{select:async()=>({fileData:Buffer.from('fixture'),fileName:'fixture.zip',_id:id})};});
 await c.download(req,res,e=>{throw e;});assert.equal(res.code,200);assert.equal(res.data.toString(),'fixture');
});
test('agency session cannot use management, mutation or data-entry routes in full application',async()=>{
 const {once}=require('node:events'),app=require('../app');const server=app.listen(0,'127.0.0.1');
 try{await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;
  for(const path of ['/api/agency/manage','/api/tokens','/api/subscriptions','/api/users','/api/brand-identity/manage']){
   const r=await fetch(base+path,{headers:{Cookie:'marcomms_agency='+'a'.repeat(43)}});assert.equal(r.status,401,path);
  }
 }finally{await new Promise(resolve=>server.close(resolve));}
});
const routes=require('../agency/routes');
const handler=path=>routes.stack.find(layer=>layer.route?.path===path).route.stack.at(-1).handle;
test('setup consumes an expiring single-use grant, hashes password and never trusts a requested other brand',async()=>{
 let used=false;mock.method(Account,'findOneAndUpdate',async(filter,change)=>{assert.equal(filter.brand,'kbz_bank');assert.ok(filter.inviteExpires.$gt instanceof Date);assert.equal(change.$unset.inviteHash,1);assert.notEqual(change.$set.passwordHash,'fixture-private-password');assert.equal(await require('bcryptjs').compare('fixture-private-password',change.$set.passwordHash),true);if(used)return null;used=true;return{_id:id};});
 const req={body:{token:'a'.repeat(43),password:'fixture-private-password',brand:'bank'}};
 const a=response();await handler('/setup')(req,a,e=>{throw e;});assert.equal(a.code,200);
 const b=response();await handler('/setup')(req,b,e=>{throw e;});assert.equal(b.code,400);
});
test('login binds account lookup to the link brand and creates only a separate agency session',async()=>{
 const passwordHash=await require('bcryptjs').hash('fixture-private-password',4);
 mock.method(Account,'findOne',filter=>{assert.equal(filter.brand,'kbz_pay');assert.equal(filter.active,true);return{select:async()=>({_id:id,email:'fixture@example.com',name:'Fixture',brand:'kbz_pay',version:2,expiresAt:new Date(Date.now()+86400000),passwordHash})};});
 mock.method(Session,'create',async doc=>{assert.equal(doc.version,2);assert.match(doc.tokenHash,/^[a-f0-9]{64}$/);assert.equal(doc.userId,undefined);});
 const req={body:{email:'fixture@example.com',password:'fixture-private-password',brand:'pay'}};const res=response();res.cookie=(name,token,options)=>{assert.equal(name,'marcomms_agency');assert.equal(options.httpOnly,true);assert.equal(options.sameSite,'strict');};
 await handler('/login')(req,res,e=>{throw e;});assert.equal(res.data.account.brand,'kbz_pay');assert.equal(res.data.account.passwordHash,undefined);assert.ok(res.data.csrf);
});
test('delete permanently removes the account and revokes sessions',async()=>{
 mock.method(Account,'findOne',async()=>({_id:id,active:true,version:3}));
 mock.method(Account,'deleteOne',async filter=>{assert.equal(filter.version,3);assert.equal(filter._id,id);return{deletedCount:1};});
 let revoked=false;mock.method(Session,'deleteMany',async filter=>{assert.equal(filter.accountId,id);revoked=true;});
 const res=response();await handler('/manage/:id')({params:{id},user:{_id:id}},res,e=>{throw e;});assert.equal(res.data.ok,true);assert.equal(revoked,true);
});
test('reusing a legacy deleted email removes old credentials and sessions before duplicate checks',async()=>{
 mock.method(Account,'find',filter=>{assert.equal(filter.email,'contact@example.com');assert.deepEqual(filter.deletedAt,{$ne:null});return{select:async()=>[{_id:id}]};});
 let revoked=false,removed=false;
 mock.method(Session,'deleteMany',async()=>{revoked=true;});
 mock.method(Account,'deleteOne',async filter=>{assert.equal(revoked,true);assert.equal(filter._id,id);removed=true;});
 mock.method(Account,'findOne',async()=>{assert.equal(removed,true);return{_id:'another-active-record'};});
 const post=routes.stack.find(l=>l.route?.path==='/manage'&&l.route.methods.post).route.stack.at(-1).handle;
 const res=response();await post({body:{name:'Contact',email:'contact@example.com',brand:'kbz_bank',expiresAt:new Date(Date.now()+86400000)},user:{_id:id}},res,e=>{throw e;});assert.equal(res.code,409);assert.equal(removed,true);
});
test('a reused email gets fresh credentials and a new session generation',async()=>{
 mock.method(Account,'find',()=>({select:async()=>[]}));
 mock.method(Account,'findOne',async()=>null);
 mock.method(Account,'create',async doc=>{assert.equal(doc.email,'new@example.org');assert.equal(doc.passwordHash,undefined);assert.ok(doc.version>0);assert.match(doc.inviteHash,/^[a-f0-9]{64}$/);return doc;});
 mock.method(Account,'updateOne',async()=>({matchedCount:1}));
 const post=routes.stack.find(l=>l.route?.path==='/manage'&&l.route.methods.post).route.stack.at(-1).handle;
 const res=response();await post({body:{name:'New Agency',email:'new@example.org',brand:'kbz_pay',expiresAt:new Date(Date.now()+86400000)},headers:{},user:{_id:id}},res,e=>{throw e;});assert.equal(res.code,201);assert.equal(res.data.account.brand,'kbz_pay');assert.match(res.data.setupPath,/^\/agency\/pay#invite=/);
});
