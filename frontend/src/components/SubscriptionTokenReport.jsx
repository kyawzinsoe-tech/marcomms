import React,{useState} from 'react';
import {formatNumber,formatDate} from '../utils/formatters';
import {exportTokenEntriesToCsv} from '../utils/exportCsv';
export function accountTokenReport(subscription,entries){
 const account=String(subscription.email||'').trim().toLowerCase();
 const rows=entries.filter(row=>account&&String(row.account||'').trim().toLowerCase()===account&&!row.archived&&(!subscription.start||row.date>=subscription.start)&&(!subscription.expiry||row.date<=subscription.expiry));
 const allocation=Number(subscription.initialTokens)||0,used=rows.reduce((sum,row)=>sum+(Number(row.tokens)||0),0);
 return{rows,allocation,used,remaining:Math.max(0,allocation-used),overage:Math.max(0,used-allocation)};
}
export function SubscriptionTokenReport({subscription,entries,onClose}){
 const [month,setMonth]=useState('');const report=accountTokenReport(subscription,entries);
 const rows=report.rows.filter(row=>!month||row.date?.startsWith(month));
 const months=[...new Set(report.rows.map(row=>row.date?.slice(0,7)).filter(Boolean))].sort();
 return <div className="renewal-overlay"><section className="renewal-dialog token-account-report" role="dialog" aria-modal="true" aria-label="Subscription token report"><header><h2>{subscription.product} · Token report</h2><button className="btn btn-outline" onClick={onClose} aria-label="Close token report">Close</button></header><p>{subscription.email}</p><p>{subscription.start?formatDate(subscription.start):'All recorded usage'} — {formatDate(subscription.expiry)}</p><div className="token-report-summary">{[['Allocation',report.allocation],['Recorded usage',report.used],['Remaining',report.remaining],['Over allocation',report.overage]].map(([label,value])=><div key={label}><span>{label}</span><strong>{formatNumber(value)}</strong></div>)}</div><p>Based on saved token entries for this account and subscription period. Remaining tokens depend on complete usage records.</p><label>Usage month<select value={month} onChange={event=>setMonth(event.target.value)}><option value="">All months</option>{months.map(value=><option key={value}>{value}</option>)}</select></label><p>Selected usage: <strong>{formatNumber(rows.reduce((sum,row)=>sum+Number(row.tokens||0),0))} tokens</strong></p><button className="btn btn-primary" disabled={!rows.length} onClick={()=>exportTokenEntriesToCsv(rows)}>Download usage CSV</button><div className="table-scroll"><table className="data-table"><thead><tr><th>Date</th><th>Project</th><th>Business unit</th><th>Tokens</th></tr></thead><tbody>{rows.map(row=><tr key={row.id||row._id}><td>{formatDate(row.date)}</td><td>{row.project}</td><td>{row.businessUnit||'—'}</td><td>{formatNumber(row.tokens)}</td></tr>)}</tbody></table>{!rows.length&&<p>No usage entries recorded for this selection.</p>}</div></section></div>;
}
