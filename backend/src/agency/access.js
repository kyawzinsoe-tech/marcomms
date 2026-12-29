const {Account,Session}=require('./models');
const {digest}=require('../utils/adminSecurity');
const cookieName=()=>process.env.NODE_ENV==='production'?'__Host-marcomms_agency':'marcomms_agency';
function tokenFrom(req){const values=String(req.headers.cookie||'').split(';').map(x=>x.trim().split('=')).filter(x=>x[0]===cookieName());return values.length===1&&/^[A-Za-z0-9_-]{43}$/.test(values[0][1])?values[0][1]:null;}
function setCookie(res,token,maxAge){res.cookie(cookieName(),token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge});}
async function authenticate(req,res,next){try{
 const token=tokenFrom(req);if(!token)return res.status(401).json({error:'Sign in to your agency account.'});
 const now=new Date(),session=await Session.findOne({tokenHash:digest(token),expiresAt:{$gt:now}});
 if(!session||now-new Date(session.lastSeenAt)>30*60000)return res.status(401).json({error:'Agency session expired. Sign in again.'});
 const account=await Account.findOne({_id:session.accountId,active:true,expiresAt:{$gt:now},version:session.version});
 if(!account)return res.status(401).json({error:'This agency account is expired or disabled.'});
 if(!['GET','HEAD'].includes(req.method)&&req.get('x-csrf-token')!==session.csrf)return res.status(403).json({error:'Refresh before trying again.'});
 req.agency=account;req.agencySession=session;await Session.updateOne({_id:session._id},{$set:{lastSeenAt:now}});next();
 }catch(error){next(error);}}
function brandRead(req,res,next){
 if(tokenFrom(req))return authenticate(req,res,()=>{if(req.query.brand&&req.query.brand!==req.agency.brand)return res.status(403).json({error:'This brand is not assigned to your agency.'});req.brandScope=req.agency.brand;next();});
 return require('../middleware/authMiddleware').protect(req,res,next);
}
function brandDownload(req,res,next){return brandRead(req,res,()=>req.agency?next():require('../middleware/adminMiddleware').requireAdmin(req,res,next));}
module.exports={authenticate,brandRead,brandDownload,setCookie,cookieName};
