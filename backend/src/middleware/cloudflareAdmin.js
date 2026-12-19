const {privileged}=require('../utils/adminSecurity');
const User=require('../models/User');
const {canOpenMenu}=require('../utils/menuAccess');
function configuration(){
 const url=new URL(process.env.CLOUDFLARE_AUTH_URL||'');
 if(url.protocol!=='https:' || url.pathname!=='/api/admin/internal/portal-session' || url.search || url.hash || url.username || url.password)throw Error('Invalid auth service URL');
 if((process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET||'').length<32)throw Error('Missing auth bridge secret');
 return url.href;
}
async function identity(req,action){
 const response=await fetch(configuration(),{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),headers:{
  'User-Agent':'MarcommsPortalAuth/1.0',
  Authorization:`Bearer ${process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET}`,
  Cookie:String(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('__Host-marcomm_admin_session=')).join(';'),
  ...(action?{'X-Portal-Action':action,'X-CSRF-Token':req.get('x-csrf-token')||''}:{})
 }});
 if(!response.ok){if(response.status===401)return null;throw Error('Cloudflare identity unavailable');}
 return response.json();
}
async function authenticate(req,res,next){
 try{
  const proof=await identity(req);
  if(!proof)return res.status(401).json({error:'Please sign in at /admin.'});
  if(!['admin','super_admin'].includes(proof.role)||typeof proof.email!=='string'||!/^[a-f0-9]{64}$/.test(proof.csrfToken||''))return res.status(403).json({error:'No assigned portal role.'});
  // D1 establishes identity. MongoDB retains business profiles and fine-grained
  // menu/resource permissions. Never create/promote a profile from browser data.
  const user=await User.findOne({email:proof.email.toLowerCase()});
  if(!user||!privileged(user)||((user.role==='super_admin')!==(proof.role==='super_admin')))return res.status(403).json({error:'An authorized Super Admin must link your portal permissions.'});
  if(proof.role==='admin' && proof.scope!=='portal')return res.status(403).json({error:'Portal scope is not assigned.'});
  if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.get('x-csrf-token')!==proof.csrfToken)return res.status(403).json({error:'Refresh before continuing.'});
  const menus=require('./authMiddleware').API_MENUS;
  const resource=String(req.originalUrl||'').split('?')[0].split('/')[2];
  if(menus[resource]&&!canOpenMenu(user,menus[resource]))return res.status(403).json({error:'This menu has not been assigned.'});
  const tokens=String(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('__Host-marcomm_admin_session='));
  if(tokens.length!==1)return res.status(401).json({error:'Please sign in at /admin.'});
  const token=tokens[0].split('=')[1];
  if(/^[A-Za-z0-9_-]{43}$/.test(token)&&Number.isInteger(proof.cookieMaxAge))res.cookie('__Host-marcomm_admin_session',token,{httpOnly:true,secure:true,sameSite:'strict',path:'/',maxAge:Math.min(1800,proof.cookieMaxAge)*1000});
  if(user.invitationPending)await User.updateOne({_id:user._id},{$set:{invitationPending:false}});
  req.user=user;req.cloudflareIdentity=proof;req.session={phase:'complete',mfaVerifiedAt:new Date()};next();
 }catch{return res.status(503).json({error:'Admin authentication is temporarily unavailable.'});}
}
module.exports={configuration,identity,authenticate};
