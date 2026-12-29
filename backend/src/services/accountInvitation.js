const S=require('../utils/adminSecurity');
const Reset=require('../models/PasswordReset');
const mail=require('./passwordResetEmail');
const {bridgeConfiguration}=require('../middleware/cloudflareAdmin');
async function send(req,user,action='create'){
 const record=(sent)=>require('../utils/auditLogger').logAuditEvent({actorId:req.user?._id,actorRole:req.user?.role,action:'ACCOUNT_INVITATION_EMAIL',outcome:sent?'SUCCESS':'FAILURE',targetEntity:'User',targetId:user._id});
 const admin=process.env.ADMIN_AUTH_PROVIDER==='cloudflare'&&['admin','super_admin'].includes(user.role);
 if(!admin&&process.env.EMAIL_LINK_LOGIN==='true'){try{const result=await require('./emailSignIn').deliver(user);record(result.sent);return result;}catch{record(false);return{sent:false};}}
 const token=admin?undefined:S.random();
 try{
 if(token)await Reset.findOneAndUpdate({_id:user._id},{$set:{tokenHash:S.digest(token),credentialVersion:user.credentialVersion||0,requestedAt:new Date(),expiresAt:new Date(Date.now()+15*60000),purpose:'invitation'}},{upsert:true});
 if(process.env.ADMIN_AUTH_PROVIDER==='cloudflare'){
 const url=new URL(bridgeConfiguration());url.pathname='/api/admin/internal/portal-invitation';
 const response=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','User-Agent':'MarcommsPortalAuth/1.0',Authorization:`Bearer ${process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET}`,Cookie:String(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('__Host-marcomm_admin_session=')).join(';')},body:JSON.stringify(admin?{kind:'admin',email:user.email,role:user.role,action,code:req.body.invitationCode}:{kind:'staff',email:user.email,token})});
 if(!response.ok)throw Error('Invitation email was not sent. For Admin invitations, enter a fresh authenticator code and retry.');
 }else await mail.send({to:user.email,token});
 record(true);return {sent:true};
 }catch{if(token)await Reset.deleteOne({_id:user._id,tokenHash:S.digest(token)}).catch(()=>{});record(false);return {sent:false,message:'Invitation email was not sent. Retry from Edit Account; Admin invitations require a fresh authenticator code.'};}
}
module.exports={send};
