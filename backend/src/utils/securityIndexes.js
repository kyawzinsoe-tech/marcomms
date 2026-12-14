const models=()=>[require('../models/AdminSecurity'),require('../models/AuthAttempt'),require('../models/Session'),require('../models/AuditEvent')];
async function initializeSecurityIndexes(){
 let stage='audit-collection';
 try{
  const Audit=require('../models/AuditEvent');
  await Audit.createCollection();
  await require('../models/AdminResetGrant').createCollection();
  // Preserve the existing timestamp index. A separate expiry field avoids
  // requiring collMod/dbAdmin privileges on an established production index.
  stage='security-indexes';
  await require('../models/PasswordReset').createIndexes();
  for(const Model of models())await Model.createIndexes();
  stage='audit-retention-backfill';
  const seconds=Math.max(30,Math.min(3650,Number(process.env.AUDIT_RETENTION_DAYS)||365))*86400;
  await Audit.updateMany({expiresAt:{$exists:false}},[{$set:{expiresAt:{$add:[{$convert:{input:'$timestamp',to:'date',onError:new Date(),onNull:new Date()}},seconds*1000]}}}],{updatePipeline:true});
  stage='retained-admin';
  const retained=await require('../models/User').findOne({email:'kyawzin.soe@kbzbank.com',role:'super_admin'}).select('_id');
  if(!retained)throw new Error('Retained Super Admin is missing; refusing security rollout.');
  console.log('[Security preflight] Database connection, security indexes and retained Super Admin verified.');
 }catch(error){error.securityStage=stage;throw error;}
}
module.exports={initializeSecurityIndexes};
