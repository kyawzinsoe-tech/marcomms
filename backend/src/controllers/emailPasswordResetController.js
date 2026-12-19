const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Session = require('../models/Session');
const Reset = require('../models/PasswordReset');
const Attempt = require('../models/AuthAttempt');
const S = require('../utils/adminSecurity');
const mail = require('../services/passwordResetEmail');
const {logAuditEvent} = require('../utils/auditLogger');
const generic = 'If this is an eligible account, a password reset link will arrive at its Work Email. Check your inbox and spam folder.';
const audit = (user, action, outcome='SUCCESS') => logAuditEvent({actorId:user?._id,actorRole:user?.role,action,outcome,targetEntity:'Authentication'});

async function deliver(email) {
  const user = await User.findOne({email}).select('_id email role jobLevel menuAccess canAssignDesignWork productionApprover designApprovalRole credentialVersion');
  if (!user || !S.privileged(user)) return;
  const hour = Math.floor(Date.now()/3600000);
  const count = await Attempt.findOneAndUpdate({_id:S.digest(`reset-mail:${user._id}:${hour}`)}, {$inc:{count:1},$set:{expiresAt:new Date((hour+2)*3600000)}}, {upsert:true,returnDocument:'after'});
  if (count.count > 3) return;
  const token = S.random(), hash = S.digest(token), now = new Date();
  try {
    await Reset.findOneAndUpdate({_id:user._id,requestedAt:{$lte:new Date(now-60000)}}, {$set:{tokenHash:hash,credentialVersion:user.credentialVersion||0,requestedAt:now,expiresAt:new Date(+now+15*60000)}}, {upsert:true,returnDocument:'after'});
  } catch (error) {if (error.code === 11000) return; throw error;}
  try {await mail.send({to:user.email,token}); audit(user,'PASSWORD_RESET_EMAIL_ACCEPTED');}
  catch {await Reset.deleteOne({_id:user._id,tokenHash:hash}); audit(user,'PASSWORD_RESET_EMAIL_FAILED','FAILURE');}
}
exports.request = (req,res) => {
  try {mail.configuration();}
  catch {return res.status(503).json({error:'Password reset email is not available yet. Contact the portal owner.'});}
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  // Always respond before account lookup/email delivery to avoid disclosing
  // whether a privileged account exists through response content or timing.
  res.status(202).json({message:generic});
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254) {
    setImmediate(()=>deliver(email).catch(()=>audit(null,'PASSWORD_RESET_REQUEST_FAILED','FAILURE')));
  }
};
exports.confirm = async (req,res,next) => {
  const deny = () => res.status(400).json({error:'This reset link is invalid or has expired. Request a new link.'});
  try {
    const {resetToken,password} = req.body || {};
    if (typeof resetToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(resetToken)) return deny();
    if (!S.strongPassword(password)) return res.status(400).json({error:'Use at least 12 characters and no more than 72 UTF-8 bytes.'});
    const tokenHash = S.digest(resetToken);
    // Precheck avoids doing expensive bcrypt work for random/expired tokens.
    const candidate = await Reset.findOne({tokenHash,expiresAt:{$gt:new Date()}});
    if (!candidate) return deny();
    const passwordHash = await bcrypt.hash(password,12);
    const transaction = await mongoose.startSession();
    let actor;
    try {
      await transaction.withTransaction(async()=>{
        const grant = await Reset.findOneAndDelete({tokenHash,expiresAt:{$gt:new Date()}},{session:transaction});
        if (!grant) throw Object.assign(new Error('Invalid grant'),{resetDenied:true});
        const user = await User.findById(grant._id).session(transaction);
        if (!user || (!S.privileged(user)&&!(grant.purpose==='invitation'&&user.invitationPending)) || user.authSource==='cloudflare' || (user.credentialVersion||0)!==grant.credentialVersion) throw Object.assign(new Error('Stale grant'),{resetDenied:true});
        const versionFilter = user.credentialVersion ? {credentialVersion:user.credentialVersion} : {$or:[{credentialVersion:0},{credentialVersion:{$exists:false}}]};
        const changed = await User.updateOne({_id:user._id,...versionFilter},{$set:{password:passwordHash,invitationPending:false},$inc:{credentialVersion:1}},{session:transaction});
        if (changed.modifiedCount !== 1) throw Object.assign(new Error('Concurrent reset'),{resetDenied:true});
        await Session.updateMany({userId:user._id},{$set:{status:'revoked',revokedAt:new Date()}},{session:transaction});
        actor=user;
      });
    } finally {await transaction.endSession();}
    S.setCookie(res,'',0);
    audit(actor,'ADMIN_EMAIL_PASSWORD_RESET');
    res.json({message:'Password updated. Sign in with your new password and complete authenticator verification if required for your role.'});
  } catch (error) {if (error.resetDenied) return deny(); next(error);}
};
exports.deliver = deliver;
