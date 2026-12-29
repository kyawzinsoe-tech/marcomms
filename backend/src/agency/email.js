const {Account}=require('./models');
async function deliverInvitation(req,account,token){
 let status='failed',code='EMAIL_UNAVAILABLE',messageId=null;
 try{
  const url=new URL(require('../middleware/cloudflareAdmin').bridgeConfiguration());url.pathname='/api/admin/internal/agency-invitation-email';
  const response=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json','User-Agent':'MarcommsAgencyInvitation/1.0',Authorization:`Bearer ${process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET}`,Cookie:String(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('__Host-marcomm_admin_session=')).join(';')},body:JSON.stringify({email:account.email,brand:account.brand,token})});
  const data=await response.json().catch(()=>({}));
  if(response.ok&&data.ok&&data.status==='accepted'){status='accepted';code='';messageId=typeof data.messageId==='string'?data.messageId.slice(0,200):null;}
  else code=typeof data.code==='string'&&/^[A-Z_]{1,80}$/.test(data.code)?data.code:response.status===403?'ADMIN_SESSION_REQUIRED':response.status===429?'RATE_LIMITED':'EMAIL_SEND_FAILED';
 }catch{code='EMAIL_CONNECTION_FAILED';}
 const at=new Date();await Account.updateOne({_id:account._id},{$set:{deliveryStatus:status,deliveryCode:code,deliveryAt:at,...(messageId?{deliveryMessageId:messageId}:{})}});
 account.deliveryStatus=status;account.deliveryCode=code;account.deliveryAt=at;
 return{status,code};
}
module.exports={deliverInvitation};
