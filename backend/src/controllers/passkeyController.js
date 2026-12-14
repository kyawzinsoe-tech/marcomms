const Session=require('../models/Session');
const Security=require('../models/AdminSecurity');
const {consumeFactor}=require('./authController');
const {logAuditEvent}=require('../utils/auditLogger');
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){res.status(400).json({error:'Passkey verification failed. Try again.'});}};
const audit=(req,action)=>logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action,targetEntity:'Passkey'});
function config(){if(!process.env.WEBAUTHN_RP_ID||!process.env.WEBAUTHN_ORIGIN)throw Error();return {rpID:process.env.WEBAUTHN_RP_ID,origin:process.env.WEBAUTHN_ORIGIN};}
async function challenge(req,purpose){return Session.findOneAndUpdate({_id:req.session._id,challengePurpose:purpose,challengeExpires:{$gt:new Date()}},{$unset:{challenge:1,challengePurpose:1,challengeExpires:1}},{new:false});}
exports.options=wrap(async(req,res)=>{
 const {rpID}=config();const web=await import('@simplewebauthn/server');const security=await Security.findOne({userId:req.user._id,enabled:true}).select('+passkeys');if(!security)return res.status(403).json({error:'Enroll an authenticator first.'});
 const purpose=req.body.purpose==='register'?'register':'authenticate';
 // Registration requires a fresh TOTP/recovery proof as well as the authenticated session.
 if(purpose==='register'&&!await consumeFactor(req))return res.status(401).json({error:'A fresh authenticator or recovery code is required.'});
 const options=purpose==='register'?await web.generateRegistrationOptions({rpID,rpName:'Marcomms',userName:req.user.email,userID:Buffer.from(String(req.user._id)),attestationType:'none',excludeCredentials:security.passkeys.map(p=>({id:p.id})),authenticatorSelection:{residentKey:'preferred',userVerification:'required'}}):await web.generateAuthenticationOptions({rpID,allowCredentials:security.passkeys.map(p=>({id:p.id,transports:p.transports})),userVerification:'required'});
 if(purpose==='authenticate'&&!security.passkeys.length)return res.status(400).json({error:'No passkeys enrolled. Use your authenticator.'});
 await Session.updateOne({_id:req.session._id},{$set:{challenge:options.challenge,challengePurpose:purpose,challengeExpires:new Date(Date.now()+300000)}});res.json(options);
});
exports.register=wrap(async(req,res)=>{
 const {rpID,origin}=config(),web=await import('@simplewebauthn/server');const session=await challenge(req,'register');if(!session)throw Error();
 const result=await web.verifyRegistrationResponse({response:req.body.response,expectedChallenge:session.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true});if(!result.verified)throw Error();
 const c=result.registrationInfo.credential;
 const security=await Security.findOne({userId:req.user._id}).select('+passkeys');if(security.passkeys.length>=10)return res.status(400).json({error:'Remove an old passkey first.'});
 await Security.updateOne({_id:security._id,'passkeys.id':{$ne:c.id}},{$push:{passkeys:{id:c.id,publicKey:Buffer.from(c.publicKey),counter:c.counter,transports:c.transports}}});audit(req,'PASSKEY_ENROLLED');res.json({verified:true});
});
exports.verify=wrap(async(req,res)=>{
 const {rpID,origin}=config(),web=await import('@simplewebauthn/server'),session=await challenge(req,'authenticate');if(!session)throw Error();
 const security=await Security.findOne({userId:req.user._id,enabled:true}).select('+passkeys');const c=security?.passkeys.find(p=>p.id===req.body.response?.id);if(!c)throw Error();
 const result=await web.verifyAuthenticationResponse({response:req.body.response,expectedChallenge:session.challenge,expectedOrigin:origin,expectedRPID:rpID,credential:{id:c.id,publicKey:new Uint8Array(c.publicKey),counter:c.counter,transports:c.transports},requireUserVerification:true});if(!result.verified)throw Error();
 const updated=await Security.updateOne({_id:security._id,passkeys:{$elemMatch:{id:c.id,counter:c.counter}}},{$set:{'passkeys.$.counter':result.authenticationInfo.newCounter}});if(!updated.matchedCount)throw Error();
 // Passkeys are additional verification; they NEVER complete or replace mandatory TOTP MFA.
 audit(req,'PASSKEY_VERIFIED');res.json({verified:true,mfaRequired:true});
});
exports.remove=wrap(async(req,res)=>{if(!await consumeFactor(req))return res.status(401).json({error:'A fresh authenticator or recovery code is required.'});await Security.updateOne({userId:req.user._id},{$pull:{passkeys:{id:req.params.id}}});audit(req,'PASSKEY_REMOVED');res.json({removed:true});});
