const {test,afterEach,mock}=require('node:test');const assert=require('node:assert/strict');
const Colour=require('../models/BrandColour');const c=require('../controllers/brandColourController');
const User=require('../models/User'),Session=require('../models/Session'),S=require('../utils/adminSecurity');
const prior=process.env.ADMIN_AUTH_PROVIDER;afterEach(()=>{mock.restoreAll();if(prior===undefined)delete process.env.ADMIN_AUTH_PROVIDER;else process.env.ADMIN_AUTH_PROVIDER=prior;});
const id='507f1f77bcf86cd799439011';
const body={name:'Fixture blue',hex:'005baa',brand:'kbz_bank',group:'core',cmyk:'100, 40, 0, 10',pantone:'Fixture reference',usage:'Approved usage fixture',order:1,published:true};
const res=()=>({code:200,status(n){this.code=n;return this;},set(){return this;},json(v){this.body=v;return this;}});
test('normalises HEX and derives RGB while preserving explicitly supplied print references',()=>{const fields=c.colourFields(body);assert.equal(fields.hex,'#005BAA');assert.deepEqual(fields.cmyk,[100,40,0,10]);assert.deepEqual(c.serialize({_id:id,...fields}).rgb,[0,91,170]);const noPrint=c.colourFields({...body,cmyk:'',pantone:''});assert.equal(noPrint.cmyk,null);assert.equal(noPrint.pantone,'');});
test('rejects invalid swatches and malformed print values; client identity fields are ignored',()=>{for(const change of [{hex:'url(example)'},{hex:'#fff'},{cmyk:'101,0,0,0'},{cmyk:[0,0,0]},{group:'other'},{published:'true'},{order:-1}])assert.throws(()=>c.colourFields({...body,...change}));const fields=c.colourFields({...body,createdBy:'attacker',role:'super_admin'});assert.equal(fields.createdBy,undefined);assert.equal(fields.role,undefined);});
test('public palette excludes drafts and author metadata',async()=>{mock.method(Colour,'find',query=>{assert.deepEqual(query,{published:true,brand:'kbz_bank'});return {select:()=>({sort:async()=>[{_id:id,...c.colourFields(body),createdBy:'private'}]})};});const response=res();await c.list({query:{brand:'kbz_bank'}},response,error=>{throw error;});assert.equal(response.body.colours[0].createdBy,undefined);assert.equal(response.body.colours[0].hex,'#005BAA');});
test('save binds authorship to the verified actor and only persists validated fields',async()=>{mock.method(Colour,'create',async fields=>{assert.equal(fields.createdBy,'verified-owner');assert.equal(fields.role,undefined);return {_id:id,...fields};});const response=res();await c.save({params:{},body:{...body,createdBy:'forged'},user:{_id:'verified-owner',role:'super_admin'}},response,error=>{throw error;});assert.equal(response.code,201);assert.deepEqual(response.body.colour.rgb,[0,91,170]);});
test('full app requires employee or agency sign-in for colours and restricts management and writes',async()=>{
 process.env.ADMIN_AUTH_PROVIDER='local';const {once}=require('node:events');const app=require('../app');
 mock.method(Colour,'find',query=>{assert.equal(query.published,true);return {select:()=>({sort:async()=>[{_id:id,...c.colourFields(body)}]})};});mock.method(Colour,'create',()=>assert.fail('unauthorised write'));
 mock.method(Session,'findOne',async()=>({_id:id,userId:id,phase:'complete',credentialVersion:0,lastSeenAt:new Date(),mfaVerifiedAt:new Date(),csrfHash:S.digest('fixture-csrf')}));mock.method(User,'findById',async()=>({_id:id,role:'admin',credentialVersion:0}));
 const server=app.listen(0,'127.0.0.1');try{await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;
 assert.equal((await fetch(base+'/api/brand-identity/colours?brand=kbz_bank')).status,401);
 const signedIn={headers:{Cookie:'marcomms_session='+'A'.repeat(43)+'; __Host-marcomms='+'A'.repeat(43)}};
 assert.equal((await fetch(base+'/api/brand-identity/colours?brand=kbz_bank',signedIn)).status,200);
 assert.equal((await fetch(base+'/api/brand-identity/colours/manage?brand=kbz_bank')).status,401);
 const options={method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)};
 assert.equal((await fetch(base+'/api/brand-identity/colours',options)).status,401);
 options.headers.Cookie='marcomms_session='+'A'.repeat(43)+'; __Host-marcomms='+'A'.repeat(43);options.headers['X-CSRF-Token']='fixture-csrf';
 assert.equal((await fetch(base+'/api/brand-identity/colours',options)).status,403);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
