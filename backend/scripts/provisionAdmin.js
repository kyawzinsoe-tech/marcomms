// Offline operator-only provisioning. Never run from an HTTP route or normal server startup.
require('dotenv').config();
const mongoose=require('mongoose');
const User=require('../src/models/User');
const Session=require('../src/models/Session');
const Security=require('../src/models/AdminSecurity');
const {strongPassword}=require('../src/utils/adminSecurity');
const {logAuditEvent}=require('../src/utils/auditLogger');
(async()=>{
 const {BOOTSTRAP_ADMIN_EMAIL:email,BOOTSTRAP_ADMIN_PASSWORD:password,BOOTSTRAP_ADMIN_NAME:name}=process.env;
 if(!email||!name||!strongPassword(password))throw Error('Provide bootstrap name, email and a password of 12 characters minimum, 72 UTF-8 bytes maximum.');
 await require('../src/config/db')();
 const existing=await User.findOne({email:email.trim().toLowerCase()});
 const count=await User.countDocuments({role:'super_admin'});
 if(count && process.env.ADMIN_RECOVERY_ACK!=='IDENTITY_VERIFIED')throw Error('An Admin already exists. Use its Super Admin workflow, or the documented identity-verified operator recovery process.');
 let user=existing;
 if(user){user.password=password;await user.save();await Session.updateMany({userId:user._id},{$set:{status:'revoked',revokedAt:new Date()}});
 if(process.env.ADMIN_RESET_MFA==='IDENTITY_VERIFIED')await Security.deleteOne({userId:user._id});
 }else user=await User.create({name,email,password,role:'super_admin'});
 logAuditEvent({actorId:'offline-operator',actorRole:'operator',action:existing?'ADMIN_OPERATOR_RECOVERY':'FIRST_ADMIN_PROVISIONED',targetEntity:'User',targetId:user._id});
 console.log('Provisioning completed. Sign in and enroll authenticator MFA.');
 await new Promise(r=>setTimeout(r,200));await mongoose.disconnect();
})().catch(async e=>{console.error('Provisioning failed:',e.name);await mongoose.disconnect();process.exitCode=1;});
