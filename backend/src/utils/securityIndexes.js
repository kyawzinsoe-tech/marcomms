// Security indexes are explicit in production so an existing non-TTL audit index
// can be converted safely before createIndexes checks its options.
const mongoose=require('mongoose');
const models=()=>[require('../models/AdminSecurity'),require('../models/AuthAttempt'),require('../models/Session'),require('../models/AuditEvent')];
async function initializeSecurityIndexes(){
 const Audit=require('../models/AuditEvent');
 await Audit.createCollection();
 const indexes=await Audit.collection.indexes();
 const timestamp=indexes.find(index=>Object.keys(index.key).length===1&&index.key.timestamp===1);
 const seconds=Math.max(30,Math.min(3650,Number(process.env.AUDIT_RETENTION_DAYS)||365))*86400;
 if(timestamp && timestamp.expireAfterSeconds!==seconds){
  await mongoose.connection.db.command({collMod:Audit.collection.collectionName,index:{name:timestamp.name,expireAfterSeconds:seconds}});
 }
 for(const Model of models())await Model.createIndexes();
 const retained=await require('../models/User').findOne({email:'kyawzin.soe@kbzbank.com',role:'super_admin'}).select('_id');
 if(!retained)throw new Error('Retained Super Admin is missing; refusing security rollout.');
 console.log('[Security preflight] Database connection, security indexes and retained Super Admin verified.');
}
module.exports={initializeSecurityIndexes};
