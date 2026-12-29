const express=require('express'),bcrypt=require('bcryptjs');
const {Account,Session}=require('./models'),S=require('../utils/adminSecurity');
const {authenticate,setCookie,cookieName}=require('./access');
const {protect}=require('../middleware/authMiddleware'),{requireSuperAdmin}=require('../middleware/adminMiddleware'),{throttle}=require('../middleware/authSecurity');
const {logAuditEvent}=require('../utils/auditLogger');
const router=express.Router();
const safe=a=>({id:String(a._id),name:a.name,email:a.email,brand:a.brand,active:a.active,expiresAt:a.expiresAt,deliveryStatus:a.deliveryStatus||'not_sent',deliveryCode:a.deliveryCode||'',deliveryAt:a.deliveryAt,deletedAt:a.deletedAt||null});
const {deliverInvitation}=require('./email');
const brandOf=x=>({bank:'kbz_bank',pay:'kbz_pay'})[x];
router.get('/manage',protect,requireSuperAdmin,async(req,res,next)=>{try{res.json({accounts:(await Account.find(req.query.includeDeleted==='true'?{}:{deletedAt:null}).sort({createdAt:-1})).map(safe)});}catch(e){next(e);}});
router.post('/manage',protect,requireSuperAdmin,async(req,res,next)=>{try{
 const {name,email,brand,expiresAt}=req.body,expiry=new Date(expiresAt);
 if(typeof name!=='string'||!name.trim()||name.length>120||typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!['kbz_bank','kbz_pay'].includes(brand)||!Number.isFinite(+expiry)||expiry<=new Date()||expiry>Date.now()+366*86400000)return res.status(400).json({error:'Enter agency name, email, Bank or Pay, and an expiry within one year.'});
 if(await Account.findOne({email:email.trim().toLowerCase()}))return res.status(409).json({error:'An agency account already exists for this email. Use Send invitation again.'});
 const token=S.random(),account=await Account.create({_id:require('mongoose').Types.ObjectId.createFromHexString(S.digest('agency:'+email.trim().toLowerCase()).slice(0,24)),name:name.trim(),email:email.trim().toLowerCase(),brand,expiresAt:expiry,inviteHash:S.digest(token),inviteExpires:new Date(Date.now()+72*3600000),createdBy:req.user._id});
 logAuditEvent({actorId:req.user._id,action:'AGENCY_ACCOUNT_CREATED',targetEntity:'AgencyAccount',targetId:account._id,metadata:{brand}});
 const delivery=await deliverInvitation(req,account,token);
 res.status(201).json({delivery,account:safe(account),setupPath:`/agency/${brand==='kbz_bank'?'bank':'pay'}#invite=${token}`,message:delivery.status==='accepted'?'Account created. The email provider accepted the invitation; inbox delivery is not yet confirmed.':'Account created, but the invitation email was not sent. Use Send invitation again or share the private setup link.'});
 }catch(e){if(e.code===11000)return res.status(409).json({error:'An agency account already exists for this email.'});next(e);}});
router.delete('/manage/:id',protect,requireSuperAdmin,async(req,res,next)=>{try{
 if(!require('mongoose').isValidObjectId(req.params.id))return res.status(400).json({error:'Invalid account.'});
 const a=await Account.findOne({_id:req.params.id,deletedAt:null});if(!a)return res.status(404).json({error:'Account not found.'});
 const changed=await Account.updateOne({_id:a._id,version:a.version,deletedAt:null},{$set:{deletedAt:new Date(),deletedWasActive:a.active,active:false},$inc:{version:1},$unset:{inviteHash:1,inviteExpires:1}});
 if(changed.matchedCount!==1)return res.status(409).json({error:'Account changed. Refresh and try again.'});
 await Session.deleteMany({accountId:a._id});logAuditEvent({actorId:req.user._id,action:'AGENCY_ACCOUNT_DELETED',targetEntity:'AgencyAccount',targetId:a._id});res.json({ok:true,message:'Account deleted. Access revoked. It can be restored from Deleted accounts.'});
 }catch(e){next(e);}});
router.post('/manage/:id/restore',protect,requireSuperAdmin,async(req,res,next)=>{try{
 if(!require('mongoose').isValidObjectId(req.params.id))return res.status(400).json({error:'Invalid account.'});
 const a=await Account.findOne({_id:req.params.id,deletedAt:{$ne:null}});if(!a)return res.status(404).json({error:'Deleted account not found.'});
 const changed=await Account.updateOne({_id:a._id,version:a.version,deletedAt:a.deletedAt},{$set:{active:!!a.deletedWasActive},$unset:{deletedAt:1,deletedWasActive:1},$inc:{version:1}});
 if(changed.matchedCount!==1)return res.status(409).json({error:'Account changed. Refresh and try again.'});
 logAuditEvent({actorId:req.user._id,action:'AGENCY_ACCOUNT_RESTORED',targetEntity:'AgencyAccount',targetId:a._id});res.json({ok:true,message:'Account restored. Old sessions and setup links remain invalid.'});
 }catch(e){next(e);}});
router.post('/manage/:id/disable',protect,requireSuperAdmin,async(req,res,next)=>{try{
 if(!require('mongoose').isValidObjectId(req.params.id))return res.status(400).json({error:'Invalid account.'});
 const a=await Account.findByIdAndUpdate(req.params.id,{$set:{active:false},$inc:{version:1},$unset:{inviteHash:1}},{new:true});if(!a)return res.status(404).json({error:'Account not found.'});
 await Session.deleteMany({accountId:a._id});logAuditEvent({actorId:req.user._id,action:'AGENCY_ACCOUNT_DISABLED',targetEntity:'AgencyAccount',targetId:a._id});res.json({account:safe(a)});
 }catch(e){next(e);}});
router.post('/manage/:id/setup-link',protect,requireSuperAdmin,async(req,res,next)=>{try{
 if(!require('mongoose').isValidObjectId(req.params.id))return res.status(400).json({error:'Invalid account.'});
 const token=S.random(),a=await Account.findOneAndUpdate({_id:req.params.id,active:true,expiresAt:{$gt:new Date()}},{$set:{inviteHash:S.digest(token),inviteExpires:new Date(Date.now()+72*3600000)},$inc:{version:1}},{new:true});
 if(!a)return res.status(404).json({error:'Account is disabled or expired.'});
 await Session.deleteMany({accountId:a._id});logAuditEvent({actorId:req.user._id,action:'AGENCY_SETUP_LINK_REISSUED',targetEntity:'AgencyAccount',targetId:a._id});
 const delivery=await deliverInvitation(req,a,token);
 res.json({delivery,setupPath:`/agency/${a.brand==='kbz_bank'?'bank':'pay'}#invite=${token}`,message:delivery.status==='accepted'?'New invitation accepted by the email provider. Previous setup links and sessions are invalid.':'New setup link created, but email was not sent. Previous links and sessions are invalid. Share the new link privately or retry.'});
 }catch(e){next(e);}});
router.post('/setup',throttle,async(req,res,next)=>{try{
 const {token,password,brand}=req.body;if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||!S.strongPassword(password)||!brandOf(brand))return res.status(400).json({error:'Use a valid setup link and a password of at least 12 characters.'});
 const passwordHash=await bcrypt.hash(password,12),now=new Date();
 const a=await Account.findOneAndUpdate({inviteHash:S.digest(token),inviteExpires:{$gt:now},expiresAt:{$gt:now},active:true,brand:brandOf(brand)},{$set:{passwordHash},$unset:{inviteHash:1,inviteExpires:1},$inc:{version:1}},{new:true});
 if(!a)return res.status(400).json({error:'Setup link is invalid, expired or already used.'});res.json({message:'Password set. Sign in with your agency email.'});
 }catch(e){next(e);}});
router.post('/login',throttle,async(req,res,next)=>{try{
 const {email,password,brand}=req.body;if(typeof email!=='string'||email.length>254||typeof password!=='string'||Buffer.byteLength(password)>72||!brandOf(brand))return res.status(401).json({error:'Check your email, password and agency link.'});
 const a=await Account.findOne({email:email.trim().toLowerCase(),brand:brandOf(brand),active:true,expiresAt:{$gt:new Date()}}).select('+passwordHash');
 const hash=a?.passwordHash||'$2b$12$C6UzMDM.H6dfI/f/IKcEe.5RFaG7U.LxB9Gu1EJz7x9eNnQWmRzOu';
 if(!await bcrypt.compare(password,hash)||!a?.passwordHash)return res.status(401).json({error:'Check your email, password and agency link.'});
 const token=S.random(),csrf=S.random();await Session.create({accountId:a._id,tokenHash:S.digest(token),csrf,version:a.version,expiresAt:new Date(Math.min(+a.expiresAt,Date.now()+8*3600000))});setCookie(res,token,8*3600000);
 logAuditEvent({actorId:a._id,action:'AGENCY_SIGN_IN',targetEntity:'AgencyAccount',targetId:a._id});res.json({account:safe(a),csrf});
 }catch(e){next(e);}});
router.get('/session',authenticate,(req,res)=>res.json({account:safe(req.agency),csrf:req.agencySession.csrf}));
router.post('/logout',authenticate,async(req,res,next)=>{try{await Session.deleteOne({_id:req.agencySession._id});res.clearCookie(cookieName(),{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/'});res.json({ok:true});}catch(e){next(e);}});
module.exports=router;
