const User=require('../models/User');
const Session=require('../models/Session');
const {tokenFrom,digest,privileged}=require('../utils/adminSecurity');
const {canOpenMenu}=require('../utils/menuAccess');
const API_MENUS={users:'user-management',subscriptions:'subscriptions',tokens:'tokens',reminders:'alerts',backup:'reports',suppliers:'suppliers','production-orders':'production-orders',dashboard:'dashboard','important-work':'important-work',recruitment:'recruitment','gift-sets':'gift-sets','production-inventory':'production-inventory',properties:'properties','monthly-project-reports':'reports'};
function authenticate(allowPending=false){return async(req,res,next)=>{
 try{
 if(process.env.ADMIN_AUTH_PROVIDER==='cloudflare' && String(req.headers.cookie||'').includes('__Host-marcomm_admin_session='))return require('./cloudflareAdmin').authenticate(req,res,next);
 const token=tokenFrom(req);
 if(!token)return res.status(401).json({error:'Please sign in.'});
 const now=new Date();
 const session=await Session.findOne({tokenHash:digest(token),authVersion:2,status:'active',expiresAt:{$gt:now}});
 if(!session)return res.status(401).json({error:'Session expired. Please sign in again.'});
 if(now-new Date(session.lastSeenAt)>Math.max(5,Number(process.env.SESSION_IDLE_TIMEOUT_MINUTES||30))*60000){await Session.updateOne({_id:session._id},{$set:{status:'expired',revokedAt:now}});return res.status(401).json({error:'Session expired. Please sign in again.'});}
 const user=await User.findById(session.userId);
 if(user&&!['super_admin','admin','head_brand','bank_design','pay_design','comms_design','procurement_officer','viewer'].includes(user.role))return res.status(403).json({error:'No access role assigned.'});
 if(user && process.env.ADMIN_AUTH_PROVIDER==='cloudflare' && ['admin','super_admin'].includes(user.role))return res.status(401).json({error:'Admin sign-in has moved to /admin.'});
 if(!user || (session.credentialVersion||0)!==(user.credentialVersion||0))return res.status(401).json({error:'Please sign in again.'});
 if(!['GET','HEAD','OPTIONS'].includes(req.method) && (!req.get('x-csrf-token') || digest(req.get('x-csrf-token'))!==session.csrfHash))return res.status(403).json({error:'Refresh this page before trying again.'});
 if(!allowPending && (session.phase!=='complete' || (privileged(user)&&!session.mfaVerifiedAt)))return res.status(403).json({error:'Complete Admin MFA before continuing.',code:'MFA_REQUIRED'});
 req.user=user;req.session=session;
 const resource=String(req.originalUrl||'').split('?')[0].split('/')[2];
 if(!allowPending && API_MENUS[resource]&&!canOpenMenu(user,API_MENUS[resource]))return res.status(403).json({error:'This menu has not been assigned.'});
 if(now-new Date(session.lastSeenAt)>60000)await Session.updateOne({_id:session._id},{$set:{lastSeenAt:now}});
 next();
 }catch(e){next(e);}
};}
module.exports={protect:authenticate(),pending:authenticate(true)};

module.exports.API_MENUS=API_MENUS;
