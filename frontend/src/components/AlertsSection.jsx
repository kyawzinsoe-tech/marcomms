import {reminderRecipients} from '../utils/reminderRecipients';
import React, { useState, useMemo } from 'react';
import { AlertTriangle, Mail, Edit, CheckCircle2, Loader2, Calendar, User, Clock, AlertCircle, Filter } from 'lucide-react';
import { formatDate } from '../utils/formatters';
import { sendEmailReminder,runDueReminders } from '../services/emailService';

export function AlertsSection({ alerts = [], isAdmin = true, onEditSubscription, onRenewSubscription, onNotify }) {
  const [runningDue,setRunningDue] = useState(false);
  const [renewing,setRenewing]=useState(null);
  const [expiry,setExpiry]=useState('');
  const [saving,setSaving]=useState(false);
  const [renewError,setRenewError]=useState('');
  const [sent,setSent]=useState({});
  const [sendingId, setSendingId] = useState(null);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'overdue' | 'due'

  // Prioritize alerts: Overdue first (descending by days overdue), then Due Soon (ascending by days until due)
  const prioritizedAlerts = useMemo(() => {
    const sorted = [...alerts].sort((a, b) => {
      const aIsOverdue = a.type === 'overdue';
      const bIsOverdue = b.type === 'overdue';

      if (aIsOverdue && !bIsOverdue) return -1;
      if (!aIsOverdue && bIsOverdue) return 1;

      if (aIsOverdue && bIsOverdue) {
        // Both overdue: larger absolute diff (more days overdue) comes first
        return Math.abs(b.diff) - Math.abs(a.diff);
      }

      // Both due soon: smaller diff (closer to expiry) comes first
      return a.diff - b.diff;
    });

    if (activeTab === 'overdue') {
      return sorted.filter((item) => item.type === 'overdue');
    }
    if (activeTab === 'due') {
      return sorted.filter((item) => item.type === 'due');
    }
    return sorted;
  }, [alerts, activeTab]);

  const overdueCount = useMemo(() => alerts.filter((a) => a.type === 'overdue').length, [alerts]);
  const dueCount = useMemo(() => alerts.filter((a) => a.type === 'due').length, [alerts]);

  const handleSendReminder = async (sub, diff) => {
    if (!isAdmin) return;
    const targetEmail = reminderRecipients(sub).join(', ');
    if (!targetEmail) {
      onNotify('Please specify a reminder or account email first.', 'error');
      onEditSubscription(sub);
      return;
    }

    setSendingId(sub.id);
    try {
      const res = await sendEmailReminder(sub, diff);
      if (res.success) {
        setSent(value=>({...value,[sub.id]:true}));
        onNotify(res.message || `Email reminder sent to ${res.recipient}!`, 'success');
      }
    } catch (err) {
      onNotify(err.message || 'Failed to dispatch email reminder', 'error');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <section className="card alert-card" id="alerts" aria-label="Subscription Expiration & Renewal Alerts">
      <div className="card-header">
        <div>
          <h2>
            <AlertTriangle size={18} className="alert-header-icon" />
            Subscription Due / Overdue Alerts
          </h2>
          <p>
            {isAdmin
              ? 'Expired subscriptions and renewals coming due within configured alert windows.'
              : 'Overview of subscriptions currently due or overdue for renewal.'}
          </p>
        </div>
        <div className="alert-header-summary">
          {isAdmin&&<button className="btn btn-outline btn-sm" disabled={runningDue} onClick={async()=>{setRunningDue(true);try{const summary=await runDueReminders();onNotify(`Daily check: ${summary.accepted} accepted, ${summary.failed} failed, ${summary.skipped} skipped. Already attempted today will not send again.`,'info')}catch(error){onNotify(error.message,'error')}finally{setRunningDue(false)}}}>{runningDue?'Checking…':'Check due reminders now'}</button>}
          {overdueCount > 0 && (
            <span className="alert-summary-pill danger" title={`${overdueCount} expired subscription(s)`}>
              <AlertCircle size={13} /> {overdueCount} Overdue
            </span>
          )}
          {dueCount > 0 && (
            <span className="alert-summary-pill warning" title={`${dueCount} upcoming renewal(s)`}>
              <Clock size={13} /> {dueCount} Due Soon
            </span>
          )}
          <span className="count-pill count-pill-primary">
            {alerts.length} total alert{alerts.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="alert-filter-tabs" role="tablist" aria-label="Alert filter tabs">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            className={`alert-tab-btn ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            All Alerts ({alerts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overdue'}
            className={`alert-tab-btn tab-overdue ${activeTab === 'overdue' ? 'active' : ''}`}
            onClick={() => setActiveTab('overdue')}
          >
            Overdue Only ({overdueCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'due'}
            className={`alert-tab-btn tab-due ${activeTab === 'due' ? 'active' : ''}`}
            onClick={() => setActiveTab('due')}
          >
            Due Soon Only ({dueCount})
          </button>
        </div>
      )}

      {alerts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <CheckCircle2 size={24} color="#10b981" />
          </div>
          <b>All subscriptions are up to date!</b>
          <p>No subscriptions are overdue or due for renewal in their configured alert windows.</p>
        </div>
      ) : prioritizedAlerts.length === 0 ? (
        <div className="empty-state" style={{ padding: '24px 16px' }}>
          <b>No alerts in this category</b>
          <p>There are no {activeTab === 'overdue' ? 'overdue' : 'due soon'} subscriptions right now.</p>
        </div>
      ) : (
        <div className="alert-list">
          {prioritizedAlerts.map(({ subscription: sub, type, diff }) => {
            const isOverdue = type === 'overdue';
            const badgeLabel = isOverdue
              ? `${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'} overdue`
              : `Due in ${diff} day${diff === 1 ? '' : 's'}`;

            return (
              <div
                key={sub.id}
                className={`alert-item surface-light ${isOverdue ? 'alert-overdue' : 'alert-due'}`}
              >
                <div className="alert-item-info">
                  <div className="alert-title-row">
                    <span className="alert-item-title">
                      {sub.product} {sub.tool ? `— ${sub.tool}` : ''}
                    </span>
                    <span className={`alert-badge ${isOverdue ? 'overdue' : 'due'}`}>
                      {badgeLabel}
                    </span>
                  </div>
                  <div className="alert-meta">
                    <span className="alert-meta-item">
                      <Calendar size={12} />
                      <b>Expiry:</b> {formatDate(sub.expiry)}
                    </span>
                    <span className="alert-meta-item">
                      <User size={12} />
                      <b>Account:</b> {sub.email || '—'}
                    </span>
                    {reminderRecipients(sub).length > 0 && (
                      <span className="alert-meta-item">
                        <Mail size={12} />
                        <b>Reminder:</b> {reminderRecipients(sub).join(', ')}
                      </span>
                    )}
                    <span className="alert-meta-item">
                      <Clock size={12} />
                      <b>Alert Window:</b> {sub.alertDays ?? 7}d
                    </span>
                  </div>
                </div>

                {isAdmin && (
                  <div className="alert-actions">
                    {onRenewSubscription&&<button className="btn btn-primary btn-sm" onClick={()=>{setRenewing(sub);setExpiry('');setRenewError('')}}><CheckCircle2 size={16}/> Complete renewal</button>}

                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={sendingId !== null}
                      onClick={() => handleSendReminder(sub, diff)}
                      title={`Send email reminder to ${reminderRecipients(sub).join(', ') || 'no recipients'}`}
                      aria-label={`Send email reminder for ${sub.product}`}
                    >
                      {sendingId === sub.id ? (
                        <>
                          <Loader2 size={13} className="animate-spin" /> Sending...
                        </>
                      ) : (
                        <>
                          <Mail size={13} /> {sent[sub.id] ? 'Provider accepted · Send again' : 'Send Email Alert'}
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => onEditSubscription(sub)}
                      title="Edit subscription details and reminder settings"
                      aria-label={`Edit ${sub.product}`}
                    >
                      <Edit size={13} /> Edit
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {renewing&&<div className="renewal-overlay"><div className="renewal-dialog" role="dialog" aria-modal="true" aria-label="Complete renewal"><form onSubmit={async event=>{event.preventDefault();setSaving(true);setRenewError('');try{await onRenewSubscription(renewing,expiry);setRenewing(null)}catch(error){setRenewError(error.message||'Unable to save renewal.')}finally{setSaving(false)}}}><h2>Complete renewal</h2><p>{renewing.product} · Previous expiry: {formatDate(renewing.expiry)}</p><p>Enter the new expiry after renewal. Alerts clear until the next reminder window.</p><label>New expiry date<input type="date" required value={expiry} onChange={event=>setExpiry(event.target.value)}/></label>{renewError&&<p role="alert">{renewError}</p>}<div className="modal-actions"><button type="button" className="btn btn-outline" disabled={saving} onClick={()=>setRenewing(null)}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving?'Saving…':'Save renewal'}</button></div></form></div></div>}
    </section>
  );
}
