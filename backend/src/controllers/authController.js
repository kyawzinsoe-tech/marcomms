const crypto=require('crypto');
const bcrypt=require('bcryptjs');
const User=require('../models/User');
const Session=require('../models/Session');
const Security=require('../models/AdminSecurity');
const S=require('../utils/adminSecurity');
const {logAuditEvent}=require('../utils/auditLogger');
const dummyHash=bcrypt.hash(crypto.randomBytes(32).toString('hex'),12);
const secretFields='+secret +pendingSecret +recoveryHashes +passkeys';
const audit=(req,action,outcome='SUCCESS')=>logAuditEvent({actorId:req.user?._id,actorRole:req.user?.role,action,outcome,targetEntity:'Authentication'});
const publicUser=u=>({id:String(u._id),name:u.name,email:u.email,role:u.role,avatar:u.avatar,department:u.department,jobLevel:u.jobLevel,menuAccess:u.menuAccess,assignedMenus:u.assignedMenus,canAssignDesignWork:u.canAssignDesignWork,designApprovalRole:u.designApprovalRole,productionApprover:u.productionApprover});
async function issue(req,res,user,complete,mfa=false){
 if(req.session)await Session.updateOne({_id:req.session._id},{$set:{status:'revoked',revokedAt:new Date()}});
 const token=S.random(),csrf=S.digest(`csrf:${token}`),ttl=complete?8*3600000:10*60000;
 await Session.create({credentialVersion:user.credentialVersion||0,userId:user._id,tokenHash:S.digest(token),authVersion:2,phase:complete?'complete':'pending',mfaVerifiedAt:mfa?new Date():undefined,csrfHash:S.digest(csrf),expiresAt:new Date(Date.now()+ttl),lastSeenAt:new Date(),userAgent:String(req.get('user-agent')||'Browser').slice(0,200),deviceId:S.digest(String(req.get('x-device-id')||S.random()))});
 S.setCookie(res,token,ttl);return csrf;
}
const fail=(res)=>res.status(401).json({error:'Unable to verify sign-in details.'});
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){next(e);}};
exports.login=wrap(async(req,res)=>{
 const {email,password}=req.body;
 if(typeof email!=='string'||typeof password!=='string'||email.length>254||Buffer.byteLength(password)>72)return fail(res);
 const user=await User.findOne({email:email.trim().toLowerCase()}).select('+password');
 // Dummy work avoids an obvious missing-account timing distinction.
 const match=await bcrypt.compare(password,user?.password || await dummyHash);
 if(!user||user.invitationPending||!match||(S.privileged(user)&&!S.strongPassword(password))){audit(req,'SIGN_IN_FAILED','FAILURE');return fail(res);}
 if(process.env.ADMIN_AUTH_PROVIDER==='cloudflare' && ['admin','super_admin'].includes(user.role))return res.status(401).json({error:'Use Admin sign-in at /admin.'});
 req.user=user;
 const security=await Security.findOne({userId:user._id});
 const needsMfa=S.privileged(user)||security?.enabled;
 const csrfToken=await issue(req,res,user,!needsMfa);
 audit(req,'PASSWORD_VERIFIED');
 res.json(needsMfa?{mfaRequired:true,enrollmentRequired:!security?.enabled,csrfToken}:{user:publicUser(user),csrfToken});
});
exports.getMe=wrap(async(req,res)=>{res.json({user:publicUser(req.user)});});
exports.state=wrap(async(req,res)=>{
 if(req.cloudflareIdentity)return res.json({csrfToken:req.cloudflareIdentity.csrfToken,user:publicUser(req.user),mfaRequired:false,enrollmentRequired:false,authProvider:'cloudflare'});
 const csrfToken=S.digest(`csrf:${S.tokenFrom(req)}`);
 const security=await Security.findOne({userId:req.user._id});
 res.json({csrfToken,mfaRequired:req.session.phase!=='complete'||(S.privileged(req.user)&&!req.session.mfaVerifiedAt),enrollmentRequired:!security?.enabled,...(req.session.phase==='complete'&&(!S.privileged(req.user)||req.session.mfaVerifiedAt)?{user:publicUser(req.user)}:{})});
});
exports.logout=wrap(async(req,res)=>{if(req.cloudflareIdentity){await require('../middleware/cloudflareAdmin').identity(req,'logout');res.cookie('__Host-marcomm_admin_session','',{httpOnly:true,secure:true,sameSite:'strict',path:'/',maxAge:0});return res.json({message:'Signed out.'});}await Session.updateOne({_id:req.session._id},{$set:{status:'revoked',revokedAt:new Date()}});S.setCookie(res,'',0);audit(req,'SIGNED_OUT');res.json({message:'Signed out.'});});
exports.setup=wrap(async(req,res)=>{
 const existing=await Security.findOne({userId:req.user._id});
 if(existing?.enabled)return res.status(409).json({error:'Authenticator already enrolled.'});
 const secret=crypto.randomBytes(20);const OTPAuth=require('otpauth');const base32=new OTPAuth.Secret({buffer:secret}).base32;
 await Security.findOneAndUpdate({userId:req.user._id},{$set:{pendingSecret:S.encrypt(base32),pendingExpires:new Date(Date.now()+600000)}},{upsert:true});
 audit(req,'MFA_ENROLLMENT_STARTED');res.json({secret:base32,uri:S.totp(base32,req.user.email).toString()});
});
exports.enroll=wrap(async(req,res)=>{
 const security=await Security.findOne({userId:req.user._id}).select(secretFields);
 if(!security||security.enabled||!security.pendingSecret||security.pendingExpires<Date.now())return fail(res);
 const step=S.validStep(S.decrypt(security.pendingSecret),req.body.code);
 if(step===null)return fail(res);
 const recovery=S.recoveryCodes();
 const result=await Security.updateOne({_id:security._id,enabled:false,pendingSecret:security.pendingSecret},{$set:{enabled:true,secret:security.pendingSecret,lastStep:step,recoveryHashes:recovery.hashes},$unset:{pendingSecret:1,pendingExpires:1}});
 if(!result.modifiedCount)return fail(res);
 if(req.user.invitationPending)await User.updateOne({_id:req.user._id},{$set:{invitationPending:false}});const csrfToken=await issue(req,res,req.user,true,true);audit(req,'MFA_ENROLLED');res.json({user:publicUser(req.user),csrfToken,recoveryCodes:recovery.codes});
});
async function consumeFactor(req){
 const security=await Security.findOne({userId:req.user._id,enabled:true}).select(secretFields);if(!security)return false;
 if(req.body.recoveryCode){const value=String(req.body.recoveryCode);if(!/^[a-f0-9]{32}$/.test(value))return false;const hash=S.digest(value);const result=await Security.updateOne({_id:security._id,recoveryHashes:hash},{$pull:{recoveryHashes:hash}});if(result.modifiedCount){audit(req,'RECOVERY_CODE_USED');return true;}return false;}
 const step=S.validStep(S.decrypt(security.secret),req.body.code,security.lastStep);
 if(step===null)return false;
 const result=await Security.updateOne({_id:security._id,lastStep:security.lastStep},{$set:{lastStep:step}});return !!result.modifiedCount;
}
exports.verify=wrap(async(req,res)=>{if(!await consumeFactor(req)){audit(req,'MFA_FAILED','FAILURE');return fail(res);}if(req.user.invitationPending)await User.updateOne({_id:req.user._id},{$set:{invitationPending:false}});const csrfToken=await issue(req,res,req.user,true,true);audit(req,'SIGN_IN_COMPLETED');res.json({user:publicUser(req.user),csrfToken});});
exports.recovery=wrap(async(req,res)=>{if(!await consumeFactor(req))return fail(res);const recovery=S.recoveryCodes();await Security.updateOne({userId:req.user._id},{$set:{recoveryHashes:recovery.hashes}});audit(req,'RECOVERY_CODES_REPLACED');res.json({recoveryCodes:recovery.codes});});
exports.security=wrap(async(req,res)=>{const security=await Security.findOne({userId:req.user._id}).select('+passkeys');const sessions=await Session.find({userId:req.user._id,status:'active',expiresAt:{$gt:new Date()}}).select('_id userAgent createdAt lastSeenAt expiresAt');res.json({enabled:!!security?.enabled,passkeys:(security?.passkeys||[]).map(p=>({id:p.id})),sessions:sessions.map(s=>({id:s._id,device:s.userAgent,lastSeenAt:s.lastSeenAt,expiresAt:s.expiresAt,isCurrent:String(s._id)===String(req.session._id)})),passkeysAvailable:!!process.env.WEBAUTHN_RP_ID,retentionDays:Number(process.env.AUDIT_RETENTION_DAYS||365)});});
exports.revokeOwn=wrap(async(req,res)=>{const result=await Session.updateOne({_id:req.params.id,userId:req.user._id},{$set:{status:'revoked',revokedAt:new Date()}});audit(req,'SESSION_REVOKED');res.json({revoked:!!result.modifiedCount});});
exports.consumeFactor=consumeFactor;exports.issue=issue;exports.publicUser=publicUser;
