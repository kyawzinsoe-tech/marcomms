const S=require('../utils/adminSecurity'),Link=require('../models/EmailSignIn');
async function deliver(user){
 const now=new Date(),token=S.random();
 try{await Link.findOneAndUpdate({_id:user._id,requestedAt:{$lte:new Date(+now-60000)}},{$set:{tokenHash:S.digest(token),credentialVersion:user.credentialVersion||0,requestedAt:now,expiresAt:new Date(+now+900000)}},{upsert:true,returnDocument:'after'});}catch(error){if(error.code===11000)return{sent:false};throw error;}
 try{
  if(process.env.ADMIN_AUTH_PROVIDER!=='cloudflare')throw Error('Email sign-in requires the configured email bridge.');
  const url=new URL(require('../middleware/cloudflareAdmin').bridgeConfiguration());url.pathname='/api/admin/internal/portal-sign-in-email';
  const response=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','User-Agent':'MarcommsPortalAuth/1.0',Authorization:`Bearer ${process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET}`},body:JSON.stringify({email:user.email,token})});
  if(!response.ok)throw Error('Email delivery failed');return{sent:true};
 }catch{await Link.deleteOne({_id:user._id,tokenHash:S.digest(token)});return{sent:false};}
}
module.exports={deliver};
