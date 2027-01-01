function reminderRecipients(sub) {
 const values=Array.isArray(sub.reminderEmails)?sub.reminderEmails:[sub.reminderEmail||sub.email||''];
 const recipients=[...new Set(values.map(value=>String(value).trim().toLowerCase()).filter(Boolean))];
 if(recipients.length>2||recipients.some(value=>!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))throw Object.assign(new Error('Enter up to two valid reminder emails.'),{statusCode:400});
 return recipients;
}
module.exports={reminderRecipients};
