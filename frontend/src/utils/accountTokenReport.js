export function accountTokenReport(subscription,entries){
 const account=String(subscription.email||'').trim().toLowerCase();
 const rows=entries.filter(row=>account&&String(row.account||'').trim().toLowerCase()===account&&!row.archived&&(!subscription.start||row.date>=subscription.start)&&(!subscription.expiry||row.date<=subscription.expiry));
 const allocation=Number(subscription.initialTokens)||0,used=rows.reduce((sum,row)=>sum+(Number(row.tokens)||0),0);
 return{rows,allocation,used,remaining:Math.max(0,allocation-used),overage:Math.max(0,used-allocation)};
}
