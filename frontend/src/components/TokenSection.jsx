import {TEAM_COLUMNS,tokenTeamSummary} from '../utils/tokenTeamSummary';
import {UsageGuide} from './UsageGuide';
import { scopedTokenData } from '../utils/tokenScope';
import { exportTokenEntriesToCsv } from '../utils/exportCsv';
import React, { useMemo, useState } from 'react';
import { ChartNoAxesCombined, Plus, FileChartColumn, CalendarRange, Database, Download, Building2 } from 'lucide-react';
import { TrendChart } from './TrendChart';
import { formatNumber, formatMoney, formatMonthName } from '../utils/formatters';

export function TokenSection({
  entries: originalEntries = [],
  subscriptions = [],
  allEntries: originalAllEntries = [],
  reportMonth,
  selectedYear,
  tokenAllocationTotal: originalAllocation = 0,
  tokensUsedTotal: originalUsed = 0,
  tokenCostTotal: originalCost = 0,
  isAdmin = true,
  onNewTokenEntry,
  scope = 'All',
  onScopeChange = () => {},
  onPrintMonthly,
  onPrintYearly
}) {

  const scoped=scopedTokenData(subscriptions,originalAllEntries,scope);
  const allEntries=scoped.entries;
  const entries=scope==='All'?originalEntries:allEntries.filter(row=>row.date?.slice(0,7)===reportMonth);
  const tokenAllocationTotal=scope==='All'?originalAllocation:0;
  const tokensUsedTotal=scope==='All'?originalUsed:entries.reduce((sum,row)=>sum+Number(row.tokens||0),0);
  const tokenCostTotal=scope==='All'?originalCost:entries.reduce((sum,row)=>sum+Number(row.cost||0),0);
  const [rangeYear, setRangeYear] = useState(selectedYear);
  const [fromMonth, setFromMonth] = useState(1);
  const [toMonth, setToMonth] = useState(12);
  const years = [...new Set([selectedYear, ...allEntries.map(e => Number(e.date?.slice(0,4))).filter(Boolean)])].sort((a,b)=>b-a);
  const monthlyRows = Array.from({length:toMonth-fromMonth+1}, (_,i) => {
    const month = `${rangeYear}-${String(fromMonth+i).padStart(2,'0')}`;
    const records = allEntries.filter(e => !e.archived && e.date?.slice(0,7) === month);
    return {month, teams:tokenTeamSummary(records), count:records.length, tokens:records.reduce((n,e)=>n+Number(e.tokens||0),0), cost:records.reduce((n,e)=>n+Number(e.cost||0),0)};
  });
  // Safe Calculations
  const remainingTokens = useMemo(() => {
    if (tokenAllocationTotal <= 0) return 0;
    return Math.max(0, tokenAllocationTotal - tokensUsedTotal);
  }, [tokenAllocationTotal, tokensUsedTotal]);

  const burnRatePercent = useMemo(() => {
    if (tokenAllocationTotal <= 0) return null;
    const pct = (tokensUsedTotal / tokenAllocationTotal) * 100;
    return Math.min(100, Math.max(0, pct));
  }, [tokenAllocationTotal, tokensUsedTotal]);

  return (
    <section className="grid-two-columns" id="tokens" aria-label="Magnific AI Token Usage and Analytics">
      <article className="card" style={{ marginBottom: 0 }}>
        <div className="card-header">
          <div>
            <h2>
              <ChartNoAxesCombined size={22} className="token-section-icon" aria-hidden="true" />
              Magnific AI — Token Consumption & Analytics
            </h2>
            <p>
              {isAdmin
                ? `Track monthly token burn rates, remaining balances, and daily consumption for ${formatMonthName(reportMonth)}.`
                : `Monthly token consumption overview and burn trends for ${formatMonthName(reportMonth)}.`}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onNewTokenEntry}
              title="Record a new AI generation or upscaling session"
            >
              <Plus size={15} /> New Token Entry
            </button>
          )}
        </div>

        <div className="token-account-toolbar" aria-label="Business unit reports">
          {['All','Bank','Pay','Creative','Shared'].map(value=><button type="button" key={value} className={scope===value?'btn btn-primary':'btn btn-outline'} aria-pressed={scope===value} onClick={()=>onScopeChange(value)}>{value==='All'?'All teams':value==='Shared'?'Joint projects':value}</button>)}
          <button className="btn btn-outline" disabled={!allEntries.length} onClick={()=>exportTokenEntriesToCsv(allEntries.filter(row=>row.date?.slice(0,4)===String(rangeYear)&&Number(row.date?.slice(5,7))>=fromMonth&&Number(row.date?.slice(5,7))<=toMonth))}><Download size={18} aria-hidden="true"/> Export CSV</button>
        </div>
        <p>ရွေးထားသောအဖွဲ့၏ Report နှင့် အောက်ရှိ Entry စာရင်းကို အတူပြပါသည်။ ပေါင်းလုပ်သော Entry သည် သက်ဆိုင်ရာအဖွဲ့နှစ်ခုတွင် ပါဝင်ပြီး All teams တွင် တစ်ကြိမ်သာတွက်ပါသည်။ အဖွဲ့အလိုက် စုစုပေါင်းများကို ထပ်ပေါင်းမတွက်ပါနှင့်။ CSV သည် အောက်တွင်ရွေးထားသော Year / Month range အတိုင်း ထုတ်ပါမည်။</p>
        <UsageGuide tokens />
        {/* 6-Metric Token KPI Grid */}
        <div className="token-stat-grid">
          <div className="token-stat-box">
            <span className="token-stat-label">Usage Entries</span>
            <div className="token-stat-value">{entries.length}</div>
            <span className="token-stat-subtext">Logged sessions</span>
          </div>

          <div className="token-stat-box">
            <span className="token-stat-label">Tokens Consumed</span>
            <div className="token-stat-value" style={{ color: 'var(--primary-hover)' }}>
              {formatNumber(tokensUsedTotal)}
            </div>
            <span className="token-stat-subtext">{formatMonthName(reportMonth)} total</span>
          </div>

          <div className="token-stat-box">
            <span className="token-stat-label">Initial Allocation</span>
            <div className="token-stat-value">
              {tokenAllocationTotal > 0 ? formatNumber(tokenAllocationTotal) : '—'}
            </div>
            <span className="token-stat-subtext">{scope==='All'?'Active subscriptions':'Team usage may span tool accounts; use Subscription Token report for balances'}</span>
          </div>

          <div className="token-stat-box">
            <span className="token-stat-label">Allocation − selected month usage</span>
            <div
              className="token-stat-value"
              style={{ color: remainingTokens > 0 ? 'var(--success-text)' : 'var(--text-muted)' }}
            >
              {tokenAllocationTotal > 0 ? formatNumber(remainingTokens) : '—'}
            </div>
            <span className="token-stat-subtext">Allocation minus recorded monthly usage</span>
          </div>

          <div className="token-stat-box">
            <span className="token-stat-label">Consumption Rate</span>
            <div className="token-stat-value" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {burnRatePercent !== null ? (
                <>
                  <span>{burnRatePercent.toFixed(1)}%</span>
                  <span
                    className={`token-burn-pill ${
                      burnRatePercent > 90
                        ? 'danger'
                        : burnRatePercent > 75
                        ? 'warning'
                        : 'success'
                    }`}
                  >
                    {burnRatePercent > 90 ? 'High' : burnRatePercent > 75 ? 'Moderate' : 'Optimal'}
                  </span>
                </>
              ) : (
                '—'
              )}
            </div>
            <span className="token-stat-subtext">Selected month usage ÷ allocation</span>
          </div>

          <div className="token-stat-box">
            <span className="token-stat-label">Estimated Cost</span>
            <div className="token-stat-value" style={{ color: '#0d9488' }}>
              {formatMoney(tokenCostTotal)}
            </div>
            <span className="token-stat-subtext">Recorded usage value · not a subscription bill</span>
          </div>
        </div>

        <div className="token-range-controls" aria-label="Monthly token range">
          <label>Year<select value={rangeYear} onChange={e=>setRangeYear(Number(e.target.value))}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
          <label>From month<select value={fromMonth} onChange={e=>{const m=Number(e.target.value);setFromMonth(m);if(m>toMonth)setToMonth(m);}}>{Array.from({length:12},(_,i)=><option key={i} value={i+1}>{new Date(2026,i,1).toLocaleString('en',{month:'long'})}</option>)}</select></label>
          <label>To month<select value={toMonth} onChange={e=>setToMonth(Number(e.target.value))}>{Array.from({length:13-fromMonth},(_,i)=><option key={i} value={fromMonth+i}>{new Date(2026,fromMonth+i-1,1).toLocaleString('en',{month:'long'})}</option>)}</select></label>
        </div>
        <h3>လစဉ် အဖွဲ့အလိုက် Token အသုံးပြုမှု</h3>
        <p>ကော်လံတစ်ခုစီတွင် Tokens / Entry အရေအတွက် / မှတ်တမ်းတင်ထားသော Cost ကိုပြပါသည်။ ပေါင်းလုပ်သောအလုပ်များကို Joint တွင် တစ်ကြိမ်သာတွက်ပြီး Bank / Pay / Creative ထဲ ထပ်မပေါင်းထားပါ။ Other သည် အခြားအဖွဲ့ သို့မဟုတ် အဖွဲ့မသတ်မှတ်ရသေးသော Entry များဖြစ်ပါသည်။</p>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Month</th>{TEAM_COLUMNS.map(team=><th key={team}>{team==='Joint'?'Joint projects':team}</th>)}<th>Total tokens</th><th>Total cost (USD)</th></tr></thead><tbody>{monthlyRows.map(row=><tr key={row.month}><td>{formatMonthName(row.month)}</td>{TEAM_COLUMNS.map(team=><td key={team}><strong>{formatNumber(row.teams[team].tokens)}</strong><div>{row.teams[team].count} entries · {formatMoney(row.teams[team].cost)}</div></td>)}<td>{formatNumber(row.tokens)}</td><td>{formatMoney(row.cost)}</td></tr>)}</tbody><tfoot><tr><th>Total</th>{TEAM_COLUMNS.map(team=><td key={team}><strong>{formatNumber(monthlyRows.reduce((n,r)=>n+r.teams[team].tokens,0))}</strong><div>{formatMoney(monthlyRows.reduce((n,r)=>n+r.teams[team].cost,0))}</div></td>)}<td>{formatNumber(monthlyRows.reduce((n,r)=>n+r.tokens,0))}</td><td>{formatMoney(monthlyRows.reduce((n,r)=>n+r.cost,0))}</td></tr></tfoot></table></div>
        {/* Daily Trend Chart */}
        <div>
          <div className="chart-header">
            <strong style={{ fontSize: '13.5px', color: 'var(--text-primary)', fontWeight: 700 }}>
              Daily Usage Burn Trend
            </strong>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {formatMonthName(reportMonth)}
            </span>
          </div>
          <TrendChart entries={entries} reportMonth={reportMonth} />
        </div>
      </article>

      {/* Aside Quick Reports */}
      <aside className="card" style={{ marginBottom: 0 }}>
        <div className="card-header" style={{ marginBottom: '12px' }}>
          <div>
            <h2>
              <FileChartColumn size={22} className="token-section-icon" aria-hidden="true" />
              Executive Reports
            </h2>
            <p>{isAdmin ? 'Generate print-ready management briefs.' : 'Reporting summaries.'}</p>
          </div>
        </div>

        {isAdmin ? (
          <>
            <button
              type="button"
              className="quick-report-btn"
              onClick={()=>onPrintMonthly(scope)}
              title="Download print-ready monthly PDF report"
            >
              <div className="quick-report-icon">
                <FileChartColumn size={21} aria-hidden="true" />
              </div>
              <div className="quick-report-info">
                <b>Monthly PDF Report</b>
                <span>{formatMonthName(reportMonth)} comprehensive report</span>
              </div>
            </button>

            <button
              type="button"
              className="quick-report-btn"
              onClick={()=>onPrintYearly(scope)}
              title="Download print-ready yearly overview PDF"
            >
              <div className="quick-report-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                <CalendarRange size={21} aria-hidden="true" />
              </div>
              <div className="quick-report-info">
                <b>Yearly PDF Report</b>
                <span>Year {selectedYear} executive overview</span>
              </div>
            </button>
          </>
        ) : (
          <div style={{ padding: '12px', background: 'var(--bg-surface-secondary)', borderRadius: '10px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
            Executive PDF reports and raw export downloads are accessible by authorized administrators.
          </div>
        )}

        <div className="info-banner" style={{ marginTop: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <Database size={18} aria-hidden="true" />
            <h4>Recorded usage</h4>
          </div>
          <p>
            Reports use saved Portal entries and subscription allocations. External Magnific usage is not automatically imported.
          </p>
        </div>
      </aside>
    </section>
  );
}
