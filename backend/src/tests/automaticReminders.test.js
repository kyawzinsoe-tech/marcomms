const {test}=require('node:test');const assert=require('node:assert/strict');
const {myanmarDay,dueReminder,authenticate}=require('../services/automaticReminders');
const now=new Date('2027-01-01T18:00:00Z');
const base={status:'Active',expiry:'2027-01-09',alertDays:7,reminderEmails:['one@example.com','two@example.com']};
test('Myanmar calendar day and renewal window include boundary, overdue, and exclude disabled',()=>{
 assert.equal(myanmarDay(now),'2027-01-02');assert.equal(dueReminder(base,now).days,7);
 assert.equal(dueReminder({...base,expiry:'2027-01-10'},now),null);
 assert.equal(dueReminder({...base,expiry:'2027-01-01'},now).days,-1);
 for(const extra of [{archived:true},{status:'Inactive'},{autoReminderEnabled:false},{reminderEmails:[]},{expiry:'2027-02-30'}])assert.equal(dueReminder({...base,...extra},now),null);
});
test('scheduler authentication rejects missing secret and unrelated bearer',()=>{
 const prior=process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET;let next=0,status;
 const res={status(value){status=value;return this},json(){return this}};
 try{delete process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET;authenticate({get:()=>''},res,()=>next++);assert.equal(status,401);
 process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET='test-only-secret-with-32-characters';authenticate({get:()=> 'Bearer wrong'},res,()=>next++);assert.equal(next,0);
 authenticate({get:()=> 'Bearer '+process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET},res,()=>next++);assert.equal(next,1);
 }finally{if(prior===undefined)delete process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET;else process.env.CLOUDFLARE_AUTH_BRIDGE_SECRET=prior}
});
test('atomic daily claim prevents duplicate sends, retries next day and records failures',async()=>{
 const Subscription=require('../models/Subscription');const email=require('../services/emailService');
 const old={find:Subscription.find,claim:Subscription.findOneAndUpdate,update:Subscription.updateOne,send:email.sendReminderEmail};let day='',sends=0,status='',fail=false;
 Subscription.find=()=>({sort:async()=>[{...base,_id:'test'}]});
 Subscription.findOneAndUpdate=async(query,update)=>{await Promise.resolve();if(day===query.autoReminderDay.$ne)return null;day=update.$set.autoReminderDay;return{...base,_id:'test'}};
 Subscription.updateOne=async(query,update)=>{status=update.$set['lastAutoReminder.status']};
 email.sendReminderEmail=async data=>{assert.equal(data.scheduled,true);sends++;if(fail)throw new Error('test delivery failure');return{messageId:'test-id'}};
 delete require.cache[require.resolve('../services/automaticReminders')];const scheduler=require('../services/automaticReminders');
 try{
 const results=await Promise.all([scheduler.runDue(now),scheduler.runDue(now)]);assert.equal(sends,1);assert.equal(results.reduce((sum,row)=>sum+row.accepted,0),1);assert.equal(status,'accepted');
 await scheduler.runDue(now);assert.equal(sends,1);
 fail=true;const failed=await scheduler.runDue(new Date('2027-01-02T18:00:00Z'));assert.equal(sends,2);assert.equal(failed.failed,1);assert.equal(status,'failed');
 await scheduler.runDue(new Date('2027-01-02T18:00:00Z'));assert.equal(sends,2);
 fail=false;await scheduler.runDue(new Date('2027-01-03T18:00:00Z'));assert.equal(sends,3);assert.equal(status,'accepted');
 }finally{Subscription.find=old.find;Subscription.findOneAndUpdate=old.claim;Subscription.updateOne=old.update;email.sendReminderEmail=old.send;delete require.cache[require.resolve('../services/automaticReminders')];}
});
