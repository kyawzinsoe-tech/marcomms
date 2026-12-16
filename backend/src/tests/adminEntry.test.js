const {test}=require('node:test');
const assert=require('node:assert/strict');
test('Admin entry uses the configured canonical origin and preserves the requested path',()=>{
 const saved={...process.env};
 Object.assign(process.env,{NODE_ENV:'production',ADMIN_AUTH_PROVIDER:'cloudflare',CLOUDFLARE_AUTH_URL:'https://brand.example.test/api/admin/internal/portal-session',CLOUDFLARE_AUTH_BRIDGE_SECRET:'test-only-bridge-secret-with-32-characters'});
 try{
  const app=require('../app');
  const route=app._router.stack.find(layer=>Array.isArray(layer.route?.path) && layer.route.path.includes('/admin*'));
  const handler=route.route.stack[0].handle;
  let redirect;let nextCalls=0;
  const res={setHeader(){},redirect:(status,url)=>{redirect={status,url};}};
  handler({hostname:'marcomms.onrender.com',originalUrl:'/admin/reset?view=portal'},res,()=>nextCalls++);
  assert.deepEqual(redirect,{status:302,url:'https://brand.example.test/admin/reset?view=portal'});
  redirect=null;
  handler({hostname:'marcomms.onrender.com',originalUrl:'/'},res,()=>nextCalls++);
  assert.deepEqual(redirect,{status:302,url:'https://brand.example.test/'});
  redirect=null;
  handler({hostname:'brand.example.test',originalUrl:'/admin'},res,()=>nextCalls++);
  assert.equal(redirect,null);assert.equal(nextCalls,1);
  process.env.ADMIN_AUTH_PROVIDER='local';
  handler({hostname:'marcomms.onrender.com',originalUrl:'/admin'},res,()=>nextCalls++);
  assert.equal(redirect,null);assert.equal(nextCalls,2);
 }finally{process.env=saved;}
});
