import {tokenLedger} from '../utils/tokenLedger';
import React from 'react';
import { formatDate, formatMoney, formatNumber, formatMonthName } from '../utils/formatters';

export function PrintReport({
  scopeLabel = 'All',
  ledgerSubscriptions = [],
  ledgerEntries = [],
  sections = ['subscriptions', 'tokens'],
  type,
  reportMonth,
  selectedYear,
  subscriptions = [],
  tokenEntries = [],
  alerts = []
}) {
  const isMonthly = type === 'month';
  const reportPeriodText = isMonthly
    ? `Monthly Report Period: ${formatMonthName(reportMonth)}`
    : `Annual Portfolio Period: Calendar Year ${selectedYear}`;

  const activeSubs = (sections.includes('subscriptions') ? subscriptions : []).filter((s) => !s.archived);
  const activeTokens = (sections.includes('tokens') ? tokenEntries : []).filter((t) => !t.archived);
  const ledger=tokenLedger(ledgerSubscriptions,ledgerEntries,scopeLabel);
  const totalTokens = activeTokens.reduce((sum, e) => sum + Number(e.tokens || 0), 0);
  const totalTokenCost = activeTokens.reduce((sum, e) => sum + Number(e.cost || 0), 0);

  return (
    <div className="print-only-container">
      {scopeLabel!=='All'&&<h2>{scopeLabel==='Bank'?'KBZ Bank':scopeLabel==='Pay'?'KBZPay':scopeLabel} — Report</h2>}
      {/* Header */}
      <div className="print-header">
        <div className="print-header-top">
          <div className="print-logo-container">
            <img
              src="/images/Logo_Lockup-01.png"
              alt="KBZ Bank & KBZPay Marcomms"
              className="print-logo"
            />
          </div>
          <div className="print-header-meta">
            <div className="print-meta-pill">OFFICIAL EXECUTIVE REPORT</div>
            <div className="print-meta-date">
              Generated: {new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
            </div>
          </div>
        </div>

        <div className="print-header-titles">
          <h1 className="print-main-title">KBZ Marcomms Creative & Operations Portfolio Report</h1>
          <p className="print-period-subtitle">{reportPeriodText}</p>
        </div>
      </div>

      {/* Selected report totals */}
      <div className="print-kpi-row">
        {sections.includes('subscriptions') && <div className="print-kpi-item">
          <span>Active Subscriptions</span>
          <b>{activeSubs.length}</b>
        </div>}
        {sections.includes('tokens') && <>{[['Purchased tokens','purchased'],['Account usage (all saved)','used'],['Remaining allocation','remaining'],['Over allocation - review','overage']].map(([label,key])=><div className="print-kpi-item" key={key}><span>{label}</span><b>{formatNumber(ledger.reduce((sum,row)=>sum+row[key],0))}</b></div>)}</>}
      </div>
      {sections.includes('subscriptions') && activeSubs.length > 0 && <>
      {/* Section 1: Subscriptions Overview */}
      <h2 style={{ fontSize: '13px', marginBottom: '6px', textTransform: 'uppercase', color: '#1e293b' }}>
        1. Creative Subscriptions Overview
      </h2>
      <table className="print-table">
        <thead>
          <tr>
            <th style={{ width: '18%' }}>Product</th>
            <th style={{ width: '18%' }}>Tool / Service</th>
            <th style={{ width: '10%' }}>Plan</th>
            <th style={{ width: '10%' }}>Status</th>
            <th style={{ width: '14%' }}>Expiry Date</th>
            <th style={{ width: '12%' }}>Cost (USD)</th>
            <th style={{ width: '18%' }}>Assigned Email</th>
          </tr>
        </thead>
        <tbody>
          {activeSubs.length === 0 ? (
            <tr>
              <td colSpan="7" style={{ textAlign: 'center', color: '#94a3b8' }}>No active subscriptions recorded.</td>
            </tr>
          ) : (
            activeSubs.map((sub) => (
              <tr key={sub.id}>
                <td><b>{sub.product}</b></td>
                <td>{sub.tool || '—'}</td>
                <td>{sub.plan || '—'}</td>
                <td>{sub.status || '—'}</td>
                <td>{formatDate(sub.expiry)}</td>
                <td>{sub.cost ? formatMoney(sub.cost) : '—'}</td>
                <td style={{ fontSize: '10px' }}>{sub.email || '—'}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      </>}
      {sections.includes('tokens') && <section><h2>Token purchases &amp; account usage</h2><p>Purchased allocation and all saved usage for the matching tool account. This is separate from project-team attribution below. Balance is calculated from Portal entries, not a live provider balance.</p><table className="print-table"><thead><tr><th>Team / Tool account</th><th>Purchased</th><th>Recorded usage</th><th>Remaining</th><th>Over allocation</th></tr></thead><tbody>{ledger.map(row=><tr key={row.account}><td>{row.unit}<br/>{row.account}</td><td>{formatNumber(row.purchased)}</td><td>{formatNumber(row.used)}</td><td>{formatNumber(row.remaining)}</td><td>{row.overage?formatNumber(row.overage)+' - CHECK ENTRIES':'0'}</td></tr>)}</tbody></table>{!ledger.length&&<p>No purchased token allocation is linked to this team.</p>}{ledger.some(row=>row.overage>0)&&<p><b>Data mismatch:</b> saved usage exceeds purchased allocation. Review usage entries and missing purchases; no entries have been changed or capped.</p>}</section>}
      {sections.includes('tokens') && activeTokens.length > 0 && <>
      <h2>Project-team usage - selected period</h2><p>Joint project tokens can belong to a different tool account. These totals do not represent deductions from this team's purchased allocation.</p>
      <table className="print-table"><thead><tr><th>Business Unit</th><th>Entries</th><th>Tokens Used</th><th>Cost (USD)</th></tr></thead><tbody>{Array.from(new Set(activeTokens.map(t=>t.businessUnit || 'Unassigned'))).map(unit=>{const rows=activeTokens.filter(t=>(t.businessUnit || 'Unassigned')===unit);return rows.length ? <tr key={unit}><td>{unit}</td><td>{rows.length}</td><td>{formatNumber(rows.reduce((n,t)=>n+Number(t.tokens||0),0))}</td><td>{formatMoney(rows.reduce((n,t)=>n+Number(t.cost||0),0))}</td></tr>:null})}</tbody></table>
      {/* Section 2: AI Token Consumption */}
      <h2 style={{ fontSize: '13px', marginTop: '16px', marginBottom: '6px', textTransform: 'uppercase', color: '#1e293b' }}>
        2. AI Token Consumption History
      </h2>
      <table className="print-table">
        <thead>
          <tr>
            <th style={{ width: '14%' }}>Date</th>
            <th style={{ width: '18%' }}>Account</th>
            <th>Business Unit</th><th style={{ width: '22%' }}>Project / Usage</th>
            <th style={{ width: '16%' }}>Tokens Used</th>
            <th style={{ width: '14%' }}>Cost (USD)</th>
            <th style={{ width: '16%' }}>Notes</th>
          </tr>
        </thead>
        <tbody>
          {activeTokens.length === 0 ? (
            <tr>
              <td colSpan="6" style={{ textAlign: 'center', color: '#94a3b8' }}>No token usage entries recorded for this period.</td>
            </tr>
          ) : (
            activeTokens.map((tok) => (
              <tr key={tok.id}>
                <td>{formatDate(tok.date)}</td>
                <td>{tok.account || '—'}</td>
                <td>{tok.businessUnit || 'Unassigned'}</td><td><b>{tok.project || '—'}</b></td>
                <td>{formatNumber(tok.tokens)}</td>
                <td>{tok.cost ? formatMoney(tok.cost) : '—'}</td>
                <td>{tok.notes || '—'}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      </>}
      {/* Sign-off & Footer */}
      <div style={{ marginTop: '28px', borderTop: '1px solid #cbd5e1', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#475569' }}>
        <div>
          <b>Prepared by:</b> Marcomms Operations Team
        </div>
        <div>
          <b>Authorized by:</b> Head of Brand / Marcomms Lead
        </div>
      </div>

      <div className="print-footer">
        <div className="print-footer-left">
          copyright by kbz marcomms.
        </div>
        <div className="print-footer-right">
          KBZ Marcomms Creative Hub &bull; Confidential &bull; Internal Use Only
        </div>
      </div>
    </div>
  );
}
