const mongoose=require('mongoose');
const Token=require('../models/TokenEntry');
const Subscription=require('../models/Subscription');
const normalize=value=>String(value||'').trim().toLowerCase();
function checkBudget(purchased,used,previous,next){
 if(!Number.isFinite(next)||next<=0)throw Object.assign(new Error('Tokens used must be greater than 0.'),{statusCode:400});
 const projected=used-previous+next;
 // Existing over-allocation can be corrected downwards without blocking the repair.
 if(projected>purchased && !(previous>0&&next<=previous))throw Object.assign(new Error(`Token allocation exceeded. Purchased: ${purchased.toLocaleString('en-US')}; already used: ${used.toLocaleString('en-US')}; available for this entry: ${Math.max(0,purchased-used+previous).toLocaleString('en-US')}; entered: ${next.toLocaleString('en-US')}. Entry was not saved. Review purchases or correct existing usage.`),{statusCode:409});
}
exports.checkBudget=checkBudget;
exports.save=async(data,id)=>{
 const session=await mongoose.startSession();let saved;
 try{await session.withTransaction(async()=>{
  const existing=id?await Token.findById(id).session(session):null;
  if(id&&!existing)throw Object.assign(new Error('Token entry not found.'),{statusCode:404});
  const merged={...(existing?existing.toObject():{}),...data};
  const account=normalize(merged.account);
  const escaped=account.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const query={archived:{$ne:true},email:{$regex:`^${escaped}$`,$options:'i'}};
  // Updating the same allocation documents serializes simultaneous usage saves.
  await Subscription.updateMany(query,{$inc:{tokenUsageRevision:1}},{session});
  const subs=await Subscription.find(query).session(session);
  const purchased=subs.reduce((sum,sub)=>sum+(Number(sub.initialTokens)||0),0);
  const rows=await Token.find({archived:{$ne:true},account:{$regex:`^${escaped}$`,$options:'i'}}).session(session);
  const used=rows.reduce((sum,row)=>sum+Number(row.tokens||0),0);
  const previous=existing&&!existing.archived&&normalize(existing.account)===account?Number(existing.tokens)||0:0;
  if(!merged.archived)checkBudget(purchased,used,previous,Number(merged.tokens));
  saved=id?await Token.findByIdAndUpdate(id,{...data,account},{new:true,runValidators:true,session}):(await Token.create([{...data,account}],{session}))[0];
 });return saved;}finally{await session.endSession();}
};
