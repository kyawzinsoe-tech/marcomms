import {subscriptionUnit} from './tokenScope';
const account=value=>String(value||'').trim().toLowerCase();
export function tokenLedger(subscriptions,entries,scope='All'){
 const rows=subscriptions.filter(s=>!s.archived&&Number(s.initialTokens)>0&&(scope==='All'||subscriptionUnit(s)===scope));
 const groups=new Map();
 for(const sub of rows){const key=account(sub.email);if(!key)continue;const group=groups.get(key)||{account:key,unit:subscriptionUnit(sub),purchased:0,used:0};group.purchased+=Number(sub.initialTokens)||0;groups.set(key,group);}
 for(const row of entries){if(row.archived)continue;const group=groups.get(account(row.account));if(group)group.used+=Number(row.tokens)||0;}
 return [...groups.values()].map(row=>({...row,remaining:Math.max(0,row.purchased-row.used),overage:Math.max(0,row.used-row.purchased)}));
}
export const normalizeReportScope=value=>typeof value==='string'&&['All','Bank','Pay','Creative','Comms','Shared','Other'].includes(value)?value:'All';
