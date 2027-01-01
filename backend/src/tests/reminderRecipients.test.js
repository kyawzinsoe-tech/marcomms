const {test}=require('node:test');const assert=require('node:assert/strict');
const {reminderRecipients}=require('../services/reminderRecipients');
test('preserves legacy recipients, normalizes and deduplicates two addresses',()=>{
 assert.deepEqual(reminderRecipients({email:'old@example.com'}),['old@example.com']);
 assert.deepEqual(reminderRecipients({reminderEmails:[' A@example.com ','b@example.com']}),['a@example.com','b@example.com']);
 assert.deepEqual(reminderRecipients({reminderEmails:['A@example.com','a@example.com']}),['a@example.com']);
});
test('explicit removal never falls back to billing account; invalid lists fail',()=>{
 assert.deepEqual(reminderRecipients({email:'billing@example.com',reminderEmail:'old@example.com',reminderEmails:[]}),[]);
 assert.throws(()=>reminderRecipients({reminderEmails:['bad']}));
 assert.throws(()=>reminderRecipients({reminderEmails:['a@b.com','b@b.com','c@b.com']}));
});
test('send uses saved recipients and persists acceptance, never client recipient',async()=>{
 const Subscription=require('../models/Subscription');const service=require('../services/emailService');
 const previous={findOne:Subscription.findOne,updateOne:Subscription.updateOne,send:service.sendReminderEmail};
 let payload,update;
 Subscription.findOne=async()=>({_id:'012345678901234567890123',product:'Test',expiry:'2027-01-20',email:'account@example.com',reminderEmails:['one@example.com','two@example.com']});
 Subscription.updateOne=async(query,value)=>{update=value};
 service.sendReminderEmail=async data=>{payload=data;return{provider:'test',messageId:'accepted-id'}};
 delete require.cache[require.resolve('../controllers/reminderController')];
 const controller=require('../controllers/reminderController');let response;
 const res={status(code){this.code=code;return this},json(data){response=data;return this}};
 try{await controller.sendReminder({body:{subscriptionId:'012345678901234567890123',to:'wrong@example.com'}},res);assert.deepEqual(payload.to,['one@example.com','two@example.com']);assert.equal(response.success,true);assert.equal(update.$set.lastReminder.messageId,'accepted-id');}
 finally{Subscription.findOne=previous.findOne;Subscription.updateOne=previous.updateOne;service.sendReminderEmail=previous.send;delete require.cache[require.resolve('../controllers/reminderController')];}
});
