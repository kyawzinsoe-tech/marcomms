// Explicitly authorized account cleanup. Preserves project records and the named Super Admin.
require('dotenv').config();
const mongoose=require('mongoose');
const User=require('../src/models/User');
const Session=require('../src/models/Session');
const Security=require('../src/models/AdminSecurity');
const Audit=require('../src/models/AuditEvent');
const retainedEmail='kyawzin.soe@kbzbank.com';
(async()=>{
 await require('../src/config/db')();
 const retained=await User.findOne({email:retainedEmail});
 if(!retained || retained.role!=='super_admin')throw Error('Retained Super Admin is missing or not a Super Admin; no deletion performed.');
 const filter={role:{$in:['admin','super_admin']},_id:{$ne:retained._id}};
 const count=await User.countDocuments(filter);
 console.log(JSON.stringify({mode:process.argv.includes('--apply')?'apply':'preview',retainedSuperAdminPresent:true,adminAccountsToRemove:count}));
 if(process.argv.includes('--apply')){
  const tx=await mongoose.startSession();let removed=0;
  try{await tx.withTransaction(async()=>{
   const keep=await User.findOne({_id:retained._id,role:'super_admin',email:retainedEmail}).session(tx);if(!keep)throw Error('Retained account changed; aborted.');
   const users=await User.find(filter).select('_id').session(tx);const ids=users.map(u=>u._id);
   await Session.deleteMany({userId:{$in:ids}}).session(tx);
   await Security.deleteMany({userId:{$in:ids}}).session(tx);
   const result=await User.deleteMany({...filter,_id:{$in:ids}}).session(tx);removed=result.deletedCount;
   await Audit.create([{timestamp:new Date(),category:'SECURITY_AUDIT',actor:{id:'authorized-offline-operator',role:'operator'},action:'OLD_ADMIN_ACCOUNTS_REMOVED',target:{entity:'User'},outcome:'SUCCESS',metadata:{removedCount:removed,retainedSuperAdmin:true}}],{session:tx});
  });}finally{await tx.endSession();}
  console.log(JSON.stringify({removedCount:removed,retainedSuperAdminPresent:true}));
 }
 await mongoose.disconnect();
})().catch(async e=>{console.error('Cleanup failed; no completion claimed.',{name:e.name,code:e.code});await mongoose.disconnect();process.exitCode=1;});
