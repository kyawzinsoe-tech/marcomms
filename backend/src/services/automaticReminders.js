const crypto=require('crypto');
const Subscription=require('../models/Subscription');
const {reminderRecipients}=require('./reminderRecipients');
const {sendReminderEmail}=require('./emailService');
function myanmarDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yangon',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=type=>parts.find(item=>item.type===type).value;return `${part('year')}-${part('month')}-${part('day')}`;
}
function dueReminder(sub,now=new Date()){
 if(sub.archived||sub.status!=='Active'||sub.autoReminderEnabled===false)return null;
 const day=myanmarDay(now);const expiry=String(sub.expiry||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(expiry))return null;
 const date=new Date(expiry+'T00:00:00Z');if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==expiry)return null;
 const days=Math.round((date-new Date(day+'T00:00:00Z'))/86400000);
 if(days>Math.max(0,Math.min(365,Number(sub.alertDays??7))))return null;
 const recipients=reminderRecipients(sub);if(!recipients.length)return null;
 return{day,days,recipients};
}
async function runDue(now=new Date()){
 const summary={day:myanmarDay(now),accepted:0,failed:0,skipped:0};
 const subs=await Subscription.find({archived:{$ne:true},status:'Active',autoReminderEnabled:{$ne:false}}).sort({_id:1});
 for(const sub of subs){
  let due;try{due=dueReminder(sub,now)}catch{summary.skipped++;continue;}
  if(!due){summary.skipped++;continue;}
  // Claim before delivery: concurrent workers, retries and manual daily checks cannot duplicate an attempt.
  const claimed=await Subscription.findOneAndUpdate({_id:sub._id,expiry:sub.expiry,archived:{$ne:true},status:'Active',autoReminderEnabled:{$ne:false},autoReminderDay:{$ne:due.day}},{$set:{autoReminderDay:due.day,lastAutoReminder:{day:due.day,status:'attempting',attemptedAt:now,recipients:due.recipients}}},{new:true});
  if(!claimed){summary.skipped++;continue;}
  try{
   // Read the claimed record to honor the recipients saved at claim time.
   const recipients=reminderRecipients(claimed);if(!recipients.length)throw new Error('Recipients removed before sending.');
   const result=await sendReminderEmail({to:recipients,product:claimed.product,tool:claimed.tool,expiry:claimed.expiry,status:due.days<0?'Overdue':'Due Soon',account:claimed.email,days:due.days,scheduled:true});
   await Subscription.updateOne({_id:sub._id,autoReminderDay:due.day},{$set:{'lastAutoReminder.status':'accepted','lastAutoReminder.acceptedAt':new Date(),'lastAutoReminder.messageId':result.messageId,'lastAutoReminder.recipients':recipients,'lastAutoReminder.error':''}});summary.accepted++;
  }catch(error){
   await Subscription.updateOne({_id:sub._id,autoReminderDay:due.day},{$set:{'lastAutoReminder.status':'failed','lastAutoReminder.error':String(error.message||'Delivery failed').slice(0,400)}});summary.failed++;
  }
 }
 return summary;
}
function authenticate(req,res,next){
 const secret=process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET||'';
 const expected=crypto.createHash('sha256').update('Bearer '+secret).digest();
 const actual=crypto.createHash('sha256').update(String(req.get('authorization')||'')).digest();
 if(secret.length<32||!crypto.timingSafeEqual(expected,actual))return res.status(401).json({error:'Unauthorized'});
 next();
}
async function handleRun(req,res,next){try{res.json(await runDue())}catch(error){next(error)}}
module.exports={myanmarDay,dueReminder,runDue,authenticate,handleRun};
