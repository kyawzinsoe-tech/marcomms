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
test('public preview is a smaller PNG and never returns the original upload',async()=>{
 const sharp=require('sharp');const {createBrandPreview}=require('../services/brandPreview');
 const original=await sharp({create:{width:1600,height:900,channels:4,background:{r:0,g:91,b:170,alpha:1}}}).png().toBuffer();
 const bytes=await createBrandPreview(original),size=await sharp(bytes).metadata();
 assert.ok(size.width<=1920&&size.height<=1200);assert.equal(size.format,'png');assert.notDeepEqual(bytes,original);
 let count=0,stored;
 mock.method(Resource,'findOne',query=>{assert.equal(query.published,true);count++;return {select:async selection=>selection==='+previewData'?{...resource,extension:'png',previewData:null}:{...resource,extension:'png',fileData:original}};});
 mock.method(Resource,'updateOne',async(filter,update,options)=>{assert.equal(filter.published,true);assert.equal(options.timestamps,false);stored=update.$set.previewData;return {matchedCount:1};});
 const r=response();await c.preview({params:{id}},r,error=>{throw error;});assert.equal(count,2);assert.equal(r.headers['Content-Type'],'image/png');assert.equal(r.headers['Cache-Control'],'no-store');assert.deepEqual(r.body,stored);assert.notDeepEqual(r.body,original);
});
test('cached preview does not select original file bytes',async()=>{
 const preview=Buffer.from('fixture-derivative');
 mock.method(Resource,'findOne',query=>{assert.equal(query.published,true);return {select:async selection=>{assert.equal(selection,'+previewData');return {...resource,previewData:preview};}};});
 const r=response();await c.preview({params:{id}},r,error=>{throw error;});assert.deepEqual(r.body,preview);
});
test('unpublished resources have no public preview',async()=>{
 mock.method(Resource,'findOne',query=>{assert.equal(query.published,true);return {select:async()=>null};});
 mock.method(Resource,'updateOne',()=>assert.fail('preview generation for unpublished resource'));
 const r=response();await c.preview({params:{id}},r,error=>{throw error;});assert.equal(r.statusCode,404);
});
test('SVG previews are rasterised rather than served as active SVG content',async()=>{
 const {createBrandPreview}=require('../services/brandPreview');
 const input=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="500"><rect width="1000" height="500" fill="#005baa"/></svg>');
 const output=await createBrandPreview(input);assert.ok(output.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));assert.equal(output.includes(Buffer.from('<svg')),false);
});
test('full app rejects anonymous catalogue, preview and original downloads',async()=>{
 const {once}=require('node:events');const app=require('../app');
 const sharp=require('sharp');const preview=await sharp({create:{width:10,height:10,channels:4,background:'#005baa'}}).png().toBuffer();
 mock.method(Resource,'find',query=>{assert.equal(query.published,true);return {select:()=>({sort:async()=>[{...resource,hasPreview:true}]})};});
 mock.method(Resource,'findOne',query=>{assert.equal(query.published,true);return {select:async field=>{assert.equal(field,'+previewData');return {...resource,previewData:preview};}};});
 const server=app.listen(0,'127.0.0.1');
 try{
 await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;
 for(const path of ['/api/brand-identity',`/api/brand-identity/resources/${id}/preview`,`/api/brand-identity/resources/${id}/download`,'/api/brand-identity/colours']){const r=await fetch(base+path);assert.equal(r.status,401);}
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('metadata edit validates brand and fields without trusting injected file bytes or author',async()=>{
 let writes=0;mock.method(Resource,'findOneAndUpdate',async(filter,change,options)=>{writes++;assert.equal(filter.archived,false);assert.deepEqual(change.$set,{title:'Updated',category:'Guidelines',description:'Details',brand:'kbz_pay'});assert.equal(options.runValidators,true);return {...resource,...change.$set};});
 const r=response();await c.publish({params:{id},body:{title:' Updated ',category:'Guidelines',description:'Details',brand:'kbz_pay',fileData:'injected',createdBy:'other'},user:{_id:id,role:'super_admin'}},r,e=>{throw e;});assert.equal(r.statusCode,200);assert.equal(r.body.resource.brand,'kbz_pay');
 for(const body of [{title:''},{category:'invalid'},{brand:'invalid'},{published:'yes'},{archived:true}]){const bad=response();await c.publish({params:{id},body,user:{_id:id}},bad,e=>{throw e;});assert.equal(bad.statusCode,400);}assert.equal(writes,1);
});
test('Delete withdraws preview and download access; Restore always returns a draft',async()=>{
 mock.method(Resource,'findOneAndUpdate',async(filter,change)=>{assert.equal(filter.archived,false);assert.deepEqual(change.$set,{archived:true,published:false});return {...resource,...change.$set};});
 const req={params:{id},user:{_id:id,role:'super_admin'}},r=response();await c.remove(req,r,e=>{throw e;});assert.equal(r.body.ok,true);
 mock.method(Resource,'findOneAndUpdate',async(filter,change)=>{assert.equal(filter.archived,true);assert.deepEqual(change.$set,{archived:false,published:false});return {...resource,...change.$set};});
 const restored=response();await c.publish({...req,body:{archived:false,published:true}},restored,e=>{throw e;});assert.equal(restored.body.resource.published,false);assert.equal(restored.body.resource.archived,false);
});
test('Deleted resources are only included by the Super Admin management request',async()=>{
 mock.method(Resource,'find',filter=>{assert.equal(filter.archived,undefined);assert.equal(filter.published,undefined);return{select:()=>({sort:async()=>[{...resource,archived:true,published:false}]})};});
 const r=response();await c.list({brandManagement:true,query:{includeDeleted:'true'}},r,e=>{throw e;});assert.equal(r.body.resources[0].archived,true);
});

test('replacement validates files before atomically updating metadata, original and preview',async()=>{
 const original=Buffer.from('%PDF-1.7 replacement'),preview=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>');
 const metadata={title:'Replacement',brand:'kbz_pay',published:false,originalBytes:original.length,previewBytes:preview.length,fileName:'new.pdf',previewName:'new.svg'};
 let writes=0;mock.method(Resource,'findOneAndUpdate',async(filter,change)=>{writes++;assert.equal(filter.archived,false);assert.deepEqual(change.$set.fileData,original);assert.equal(change.$set.extension,'pdf');assert.equal(change.$set.hasPreview,true);assert.ok(Buffer.isBuffer(change.$set.previewData));assert.equal(change.$set.brand,'kbz_pay');assert.equal(change.$set.published,false);return{...resource,...change.$set};});
 const req={params:{id},body:Buffer.concat([original,preview]),get:()=>Buffer.from(JSON.stringify(metadata)).toString('base64'),user:{_id:id,role:'super_admin'}};
 const r=response();await c.replace(req,r,e=>{throw e;});assert.equal(r.statusCode,200);assert.equal(writes,1);
 const bad=response();await c.replace({...req,body:Buffer.from('bad')},bad,e=>{throw e;});assert.equal(bad.statusCode,400);assert.equal(writes,1);
});
test('a new non-image original clears the old preview and preview-only edits preserve the original',async()=>{
 const original=Buffer.from('%PDF-1.7 replacement');let metadata={originalBytes:original.length,previewBytes:0,fileName:'new.pdf'};
 mock.method(Resource,'findOneAndUpdate',async(filter,change)=>{assert.equal(change.$set.previewData,null);assert.equal(change.$set.hasPreview,false);return{...resource,...change.$set};});
 const req={params:{id},body:original,get:()=>Buffer.from(JSON.stringify(metadata)).toString('base64'),user:{_id:id,role:'super_admin'}};await c.replace(req,response(),e=>{throw e;});
 const preview=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');metadata={originalBytes:0,previewBytes:preview.length,previewName:'preview.svg'};
 mock.method(Resource,'findOneAndUpdate',async(filter,change)=>{assert.equal(change.$set.fileData,undefined);assert.equal(change.$set.extension,undefined);assert.equal(change.$set.hasPreview,true);return{...resource,...change.$set};});
 await c.replace({...req,body:preview},response(),e=>{throw e;});
});
test('high-resolution previews preserve readable detail without enlarging low-resolution originals',async()=>{
 const sharp=require('sharp'),{createBrandPreview}=require('../services/brandPreview');
 for(const width of [80,1800]){const original=await sharp({create:{width,height:Math.round(width/2),channels:4,background:'#005baa'}}).png().toBuffer();const output=await createBrandPreview(original),size=await sharp(output).metadata();assert.equal(size.width,width);assert.ok(output.length<=2*1024*1024);}
});
test('regeneration changes only the preview and guards against a concurrently replaced original',async()=>{
 const sharp=require('sharp');const original=await sharp({create:{width:1000,height:600,channels:4,background:'#005baa'}}).png().toBuffer();
 mock.method(Resource,'findOne',()=>({select:async()=>({...resource,extension:'png',fileData:original})}));
 mock.method(Resource,'findOneAndUpdate',async(filter,change)=>{assert.equal(filter.updatedAt,resource.updatedAt);assert.equal(change.$set.previewVersion,2);assert.equal(change.$set.fileData,undefined);return{...resource,...change.$set};});
 const r=response();await c.regeneratePreview({params:{id},user:{_id:id,role:'super_admin'}},r,e=>{throw e;});assert.equal(r.statusCode,200);assert.equal(r.body.resource.previewVersion,2);
});
