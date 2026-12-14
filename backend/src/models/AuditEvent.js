const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  timestamp:{type:Date,required:true},
  category:String,
  actor:{id:String,role:String},
  action:{type:String,index:true},
  target:{entity:String,id:String},
  clientIp:String,
  outcome:String,
  metadata:mongoose.Schema.Types.Mixed
},{versionKey:false});
schema.index({timestamp:1},{expireAfterSeconds:Math.max(30,Math.min(3650,Number(process.env.AUDIT_RETENTION_DAYS)||365))*86400});
module.exports = mongoose.model('AuditEvent',schema);
