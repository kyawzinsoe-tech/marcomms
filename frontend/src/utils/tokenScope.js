export function subscriptionUnit(sub){const name=String(sub.product||'').toLowerCase();if(name.includes('kbzpay')||name.includes('kbz pay'))return 'Pay';if(name.includes('kbz bank'))return 'Bank';if(name.includes('creative'))return 'Creative';return 'Other';}
export function tokenUnits(row){return String(row.businessUnit||'').split(/\s*&\s*/).map(x=>x.trim()).filter(Boolean);}
export function scopedTokenData(subscriptions,entries,scope='All'){
 const subs=subscriptions.filter(sub=>!sub.archived&&/magnific/i.test(sub.product||'')&&(scope==='All'||scope==='Shared'||subscriptionUnit(sub)===scope));
 const accounts=new Set(subs.map(sub=>String(sub.email||'').trim().toLowerCase()).filter(Boolean));
 return{subscriptions:subs,entries:entries.filter(row=>!row.archived&&(scope==='All'||(scope==='Shared'?tokenUnits(row).length>1:tokenUnits(row).length?tokenUnits(row).includes(scope):accounts.has(String(row.account||'').trim().toLowerCase())))),allocation:subs.filter(sub=>sub.status==='Active').reduce((sum,sub)=>sum+(Number(sub.initialTokens)||0),0)};
}
