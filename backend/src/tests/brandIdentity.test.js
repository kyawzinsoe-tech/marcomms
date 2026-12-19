const {test,afterEach,mock}=require('node:test');
const assert=require('node:assert/strict');
const Resource=require('../models/BrandResource');
const Session=require('../models/Session');const User=require('../models/User');
const c=require('../controllers/brandIdentityController');
const routes=require('../routes/brandIdentityRoutes');
const prior=process.env.ADMIN_AUTH_PROVIDER;
afterEach(()=>{mock.restoreAll();if(prior===undefined)delete process.env.ADMIN_AUTH_PROVIDER;else process.env.ADMIN_AUTH_PROVIDER=prior;});
const id='507f1f77bcf86cd799439011';
const resource={_id:id,title:'Brand fixture',description:'Published description',category:'Logo',brand:'kbz_bank',extension:'svg',fileName:'fixture.svg',fileData:Buffer.from('<svg></svg>'),fileSize:11,published:true,updatedAt:new Date()};
const response=()=>({statusCode:200,headers:{},status(n){this.statusCode=n;return this;},set(k,v){if(typeof k==='object')Object.assign(this.headers,k);else this.headers[k]=v;return this;},json(v){this.body=v;return this;},send(v){this.body=v;return this;}});
test('public catalogue selects published resources and never includes original bytes, paths or author details',async()=>{
 mock.method(Resource,'find',query=>{assert.deepEqual(query,{archived:false,published:true});return {select:()=>({sort:async()=>[{...resource,createdBy:'private-owner'}]})};});
 const r=response();await c.list({},r,error=>{throw error;});const data=r.body.resources[0];assert.equal(data.title,'Brand fixture');for(const field of ['fileData','fileName','createdBy','downloadUrl','storageKey'])assert.equal(data[field],undefined);
});
function request(role){
 delete process.env.ADMIN_AUTH_PROVIDER;
 mock.method(Session,'findOne',async()=>({_id:id,userId:id,phase:'complete',credentialVersion:0,lastSeenAt:new Date(),mfaVerifiedAt:new Date()}));
 mock.method(User,'findById',async()=>({_id:id,role,credentialVersion:0}));
 return {method:'GET',originalUrl:'/api/brand-identity/resources/'+id+'/download',params:{id},headers:{cookie:role?'marcomms_session='+'A'.repeat(43):''},get(k){return this.headers[k.toLowerCase()];}};
}
async function runDownload(req){const r=response();const route=routes.stack.find(layer=>layer.route?.path==='/resources/:id/download').route;await new Promise((resolve,reject)=>{r.json=v=>{r.body=v;resolve();return r;};r.send=v=>{r.body=v;resolve();return r;};let index=0;function next(error){if(error)return reject(error);const handler=route.stack[index++]?.handle;if(!handler)return resolve();Promise.resolve(handler(req,r,next)).catch(reject);}next();});return r;}
test('anonymous and staff requests cannot download originals, even with a known resource ID',async()=>{
 mock.method(Resource,'findOne',()=>assert.fail('private file lookup before role check'));
 assert.equal((await runDownload(request(null))).statusCode,401);
 assert.equal((await runDownload(request('viewer'))).statusCode,403);
});
test('authenticated Admin download checks publication and serves attachment without caching',async()=>{
 mock.method(Resource,'findOne',filter=>{assert.equal(filter.published,true);assert.equal(filter.archived,false);return {select:async()=>resource};});
 const r=await runDownload(request('admin'));assert.equal(r.statusCode,200);assert.equal(r.headers['Content-Type'],'application/octet-stream');assert.equal(r.headers['Cache-Control'],'private, no-store');assert.match(r.headers['Content-Disposition'],/^attachment;/);assert.ok(Buffer.isBuffer(r.body));
});
test('upload accepts supported file signatures and rejects renamed or oversized files',()=>{
 assert.ok(c.validFile(Buffer.from('%PDF-1.7 fixture'),'pdf'));
 assert.ok(c.validFile(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),'svg'));
 assert.ok(c.validFile(Buffer.from([80,75,3,4,0]),'zip'));
 assert.equal(c.validFile(Buffer.from('<script>fixture</script>'),'pdf'),false);
 assert.equal(c.validFile(Buffer.alloc(10*1024*1024+1),'png'),false);
 assert.equal(c.validFile(Buffer.from('fixture'),'exe'),false);
});
test('Admin cannot publish resources; publication is reserved to Super Admin',()=>{
 const {requireSuperAdmin}=require('../middleware/adminMiddleware');const r=response();requireSuperAdmin({user:{role:'admin'}},r,()=>assert.fail('publication permitted'));assert.equal(r.statusCode,403);
});
