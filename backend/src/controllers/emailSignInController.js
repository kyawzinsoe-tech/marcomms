const User=require('../models/User'),Link=require('../models/EmailSignIn'),Security=require('../models/AdminSecurity');
const S=require('../utils/adminSecurity'),auth=require('./authController');
const {logAuditEvent}=require('../utils/auditLogger');
exports.request=(req,res)=>{
 const email=typeof req.body.email==='string'?req.body.email.trim().toLowerCase():'';
 res.status(202).json({message:'If this account is invited and active, a one-time sign-in link will arrive at its email. Check inbox and spam.'});
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return;
 setImmediate(async()=>{try{const user=await User.findOne({email});if(!user||['admin','super_admin'].includes(user.role))return;const result=await require('../services/emailSignIn').deliver(user);logAuditEvent({actorId:user._id,action:result.sent?'SIGN_IN_EMAIL_SENT':'SIGN_IN_EMAIL_NOT_SENT',targetEntity:'Authentication'});}catch{console.warn('[Email sign-in] Delivery unavailable.');}});
};
exports.consume=async(req,res,next)=>{
 const deny=()=>res.status(400).json({error:'This sign-in link is invalid, expired or already used. Request another email.'});
 try{const token=req.body.token;if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return deny();
 const link=await Link.findOneAndDelete({tokenHash:S.digest(token),expiresAt:{$gt:new Date()}});if(!link)return deny();
 const user=await User.findById(link._id);if(!user||['admin','super_admin'].includes(user.role)||(user.credentialVersion||0)!==link.credentialVersion)return deny();
 await User.updateOne({_id:user._id},{$set:{authMethod:'email_link'}});
 const security=await Security.findOne({userId:user._id});req.user=user;
 const csrfToken=await auth.issue(req,res,user,false);
 logAuditEvent({actorId:user._id,action:'SIGN_IN_EMAIL_VERIFIED',targetEntity:'Authentication'});
 res.json({mfaRequired:true,enrollmentRequired:!security?.enabled,csrfToken});
 }catch(error){next(error);}
};
