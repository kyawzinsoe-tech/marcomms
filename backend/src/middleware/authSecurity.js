const Attempt=require('../models/AuthAttempt');
const {digest}=require('../utils/adminSecurity');
const allowedOrigins=()=>String(process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(',').map(s=>s.trim());
function originAllowed(req) { const origin=req.get('origin'); return !!origin && (allowedOrigins().includes(origin) || (process.env.NODE_ENV!=='production' && origin===`${req.protocol}://${req.get('host')}`)); }
function originGuard(req,res,next) {
 res.setHeader('Cache-Control','no-store');
 if(['GET','HEAD','OPTIONS'].includes(req.method))return next();
 if(!originAllowed(req) || req.get('sec-fetch-site')==='cross-site')return res.status(403).json({error:'Request origin is not allowed.'});
 next();
}
async function throttle(req,res,next) {
 try {
  // Both IP and account buckets: no raw email or IP is persisted. Fixed windows limit distributed guesses.
  const window=Math.floor(Date.now()/900000);
  const identities=[`ip:${req.ip}:60`, `account:${String(req.body?.email || req.session?.userId || req.ip).trim().toLowerCase()}:15`];
  for(const identity of identities){const limit=Number(identity.split(':').pop());const row=await Attempt.findOneAndUpdate({_id:digest(`${window}:${identity}`)},{$inc:{count:1},$set:{expiresAt:new Date((window+2)*900000)}},{upsert:true,new:true});if(row.count>limit){res.setHeader('Retry-After','900');return res.status(429).json({error:'Too many attempts. Try again later.'});}}
  await new Promise(resolve=>setTimeout(resolve,250));next();
 }catch(e){next(e);}
}
module.exports={originGuard,originAllowed,throttle};
