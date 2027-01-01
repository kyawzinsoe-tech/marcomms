const {sendReminderEmail}=require('../services/emailService');
const {reminderRecipients}=require('../services/reminderRecipients');
const Subscription=require('../models/Subscription');
exports.sendReminder=async(req,res)=>{
 let sub;
 try {
  const id=req.body.subscriptionId;
  if(typeof id!=='string'||!/^[0-9a-fA-F]{24}$/.test(id))return res.status(400).json({error:'A saved subscription is required.'});
  sub=await Subscription.findOne({_id:id,archived:{$ne:true}});
  if(!sub)return res.status(404).json({error:'Subscription not found.'});
  const recipients=reminderRecipients(sub);
  if(!recipients.length)return res.status(400).json({error:'No reminder recipients configured. Edit the subscription first.'});
  const expiryDate=new Date(sub.expiry+'T00:00:00Z');
  if(!Number.isFinite(expiryDate.getTime()))return res.status(400).json({error:'Set a valid renewal date first.'});
  const today=new Date();today.setUTCHours(0,0,0,0);
  const days=Math.ceil((expiryDate-today)/86400000);
  const result=await sendReminderEmail({to:recipients,product:sub.product,tool:sub.tool,expiry:sub.expiry,status:days<0?'Overdue':'Due Soon',account:sub.email,days,request:req});
  await Subscription.updateOne({_id:id},{$set:{lastReminder:{acceptedAt:new Date(),attemptedAt:new Date(),recipients,messageId:result.messageId,error:''}}});
  res.json({success:true,recipients,provider:result.provider,messageId:result.messageId,message:'Email provider accepted reminder for '+recipients.join(', ')+'. Inbox delivery is not yet confirmed.'});
 }catch(error){
  if(sub)await Subscription.updateOne({_id:sub._id},{$set:{'lastReminder.attemptedAt':new Date(),'lastReminder.error':error.message}}).catch(()=>{});
  res.status(error.statusCode||500).json({error:error.message||'Unable to send renewal reminder.'});
 }
};
