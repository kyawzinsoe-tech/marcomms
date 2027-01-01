import {reminderRecipients} from '../utils/reminderRecipients';
import {sendEmailReminder} from '../services/emailService';
import React, { useState, useEffect } from 'react';
import { X, Loader2, Layers, Calendar, Mail, FileText, AlertCircle, Lock } from 'lucide-react';

export function SubscriptionModal({ isOpen, onClose, onSave, subscription }) {
  const [formData, setFormData] = useState({
    product: '',
    tool: '',
    plan: 'Monthly',
    status: 'Active',
    start: '',
    expiry: '',
    cost: '',
    email: '',
    reminderEmail: '',
    alertDays: 7,
    initialTokens: '',
    purchaseNote: ''
    , invoiceDriveUrl: '', invoicePeriod: '', invoiceMonth: ''
  });

  const [recipientEmails,setRecipientEmails] = useState(['','']);
  const [emailStatus,setEmailStatus] = useState('');
  const [emailSending,setEmailSending] = useState(false);
  const [autoReminderEnabled,setAutoReminderEnabled] = useState(true);
  const [validationErrors, setValidationErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');

  useEffect(() => {
    const recipients=subscription?reminderRecipients(subscription):[];
    setRecipientEmails([recipients[0]||'',recipients[1]||'']);setEmailStatus('');setAutoReminderEnabled(subscription?.autoReminderEnabled!==false);
    if (subscription) {
      setFormData({
        product: subscription.product || '',
        tool: subscription.tool || '',
        plan: subscription.plan || 'Monthly',
        status: subscription.status || 'Active',
        start: subscription.start || '',
        expiry: subscription.expiry || '',
        cost: subscription.cost !== undefined ? String(subscription.cost) : '',
        email: subscription.email || '',
        reminderEmail: subscription.reminderEmail || '',
        alertDays: subscription.alertDays ?? 7,
        initialTokens: subscription.initialTokens !== undefined ? String(subscription.initialTokens) : '',
        purchaseNote: subscription.purchaseNote || '', invoiceDriveUrl: subscription.invoiceDriveUrl || '', invoicePeriod: subscription.invoicePeriod || '', invoiceMonth: subscription.invoiceMonth || ''
      });
    } else {
      setFormData({
        product: '',
        tool: '',
        plan: 'Monthly',
        status: 'Active',
        start: '',
        expiry: '',
        cost: '',
        email: '',
        reminderEmail: '',
        alertDays: 7,
        initialTokens: '',
        purchaseNote: '', invoiceDriveUrl: '', invoicePeriod: '', invoiceMonth: ''
      });
    }
    setValidationErrors({});
    setIsSaving(false);
    setAccountPassword('');
  }, [subscription, isOpen]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};

    if (!formData.product.trim()) {
      errors.product = 'Product name is required.';
    }
    if (!formData.tool.trim()) {
      errors.tool = 'Tool / Service category is required.';
    }
    if (formData.cost !== '' && formData.cost !== undefined && formData.cost !== null) {
      const numCost = Number(formData.cost);
      if (isNaN(numCost) || numCost < 0) {
        errors.cost = 'Monthly cost must be a positive number.';
      }
    }
    if (formData.initialTokens !== '' && formData.initialTokens !== undefined && formData.initialTokens !== null) {
      const numTokens = Number(formData.initialTokens);
      if (isNaN(numTokens) || numTokens < 0) {
        errors.initialTokens = 'Initial tokens must be a positive number.';
      }
    }
    if (accountPassword && accountPassword.length < 8) errors.accountPassword = 'Password must contain at least 8 characters.';

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    setIsSaving(true);
    try {
      await onSave({ ...formData, autoReminderEnabled, reminderEmails:recipientEmails.map(value=>value.trim()).filter(Boolean), accountPassword: accountPassword || undefined });
      onClose();
    } catch {
      // Error handled by parent handler
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="sub-modal-title">
        <div className="modal-header">
          <div>
            <h3 id="sub-modal-title">{subscription ? 'Edit Subscription' : 'Add Subscription'}</h3>
            <p>Configure tool license specifications, renewal intervals, and alert settings.</p>
          </div>
          <button type="button" className="btn-close-modal" onClick={onClose} aria-label="Close dialog" disabled={isSaving}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Section 1: License & Tool Details */}
          <div className="modal-form-section">
            <div className="modal-section-title">
              <Layers size={15} />
              <span>1. License & Tool Details</span>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="sub-product">Product Name *</label>
                <input
                  id="sub-product"
                  type="text"
                  required
                  placeholder="e.g. Magnific, Midjourney, ChatGPT"
                  value={formData.product}
                  onChange={(e) => handleChange('product', e.target.value)}
                  disabled={isSaving}
                  autoFocus
                  aria-invalid={!!validationErrors.product}
                />
                {validationErrors.product && (
                  <span className="field-error-msg">
                    <AlertCircle size={12} /> {validationErrors.product}
                  </span>
                )}
              </div>

              <div className="form-group col-span-2">
                <label htmlFor="sub-password"><Lock size={13} /> Service Account Login Password</label>
                <input
                  id="sub-password"
                  type="password"
                  autoComplete="new-password"
                  maxLength={200}
                  placeholder={subscription?.hasPassword ? 'Leave blank to keep the stored password' : 'Minimum 8 characters'}
                  value={accountPassword}
                  onChange={(e) => { setAccountPassword(e.target.value); setValidationErrors((prev) => ({ ...prev, accountPassword: '' })); }}
                  disabled={isSaving}
                  aria-invalid={!!validationErrors.accountPassword}
                />
                <small>ဝယ်ထားသော Magnific၊ ChatGPT စသည့် service account Gmail/Login ရဲ့ password ကိုထည့်ပါ။ Encrypted storage only.</small>
                {validationErrors.accountPassword && <span className="field-error-msg"><AlertCircle size={12} /> {validationErrors.accountPassword}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="sub-tool">Tool / Service *</label>
                <input
                  id="sub-tool"
                  type="text"
                  required
                  placeholder="e.g. AI Upscaler, Content Creation"
                  value={formData.tool}
                  onChange={(e) => handleChange('tool', e.target.value)}
                  disabled={isSaving}
                  aria-invalid={!!validationErrors.tool}
                />
                {validationErrors.tool && (
                  <span className="field-error-msg">
                    <AlertCircle size={12} /> {validationErrors.tool}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="sub-plan">Billing Plan</label>
                <select
                  id="sub-plan"
                  value={formData.plan}
                  onChange={(e) => handleChange('plan', e.target.value)}
                  disabled={isSaving}
                >
                  <option value="Monthly">Monthly</option>
                  <option value="Yearly">Yearly</option>
                  <option value="Pay As You Go">Pay As You Go</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="sub-status">Status</label>
                <select
                  id="sub-status"
                  value={formData.status}
                  onChange={(e) => handleChange('status', e.target.value)}
                  disabled={isSaving}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Timeline & Cost */}
          <div className="modal-form-section">
            <div className="modal-section-title">
              <Calendar size={15} />
              <span>2. Timeline & Costs</span>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="sub-start">Start Date</label>
                <input
                  id="sub-start"
                  type="date"
                  value={formData.start}
                  onChange={(e) => handleChange('start', e.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="form-group">
                <label htmlFor="sub-expiry">Expiry / Renewal Date</label>
                <input
                  id="sub-expiry"
                  type="date"
                  value={formData.expiry}
                  onChange={(e) => handleChange('expiry', e.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="form-group">
                <label htmlFor="sub-cost">Plan Cost (USD) · Monthly = per month / Yearly = per year</label>
                <input
                  id="sub-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 24.00"
                  value={formData.cost}
                  onChange={(e) => handleChange('cost', e.target.value)}
                  disabled={isSaving}
                  aria-invalid={!!validationErrors.cost}
                />
                {validationErrors.cost && (
                  <span className="field-error-msg">
                    <AlertCircle size={12} /> {validationErrors.cost}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="sub-tokens">Tokens included in this subscription period</label>
                <input
                  id="sub-tokens"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 2500"
                  value={formData.initialTokens}
                  onChange={(e) => handleChange('initialTokens', e.target.value)}
                  disabled={isSaving}
                  aria-invalid={!!validationErrors.initialTokens}
                />
                {validationErrors.initialTokens && (
                  <span className="field-error-msg">
                    <AlertCircle size={12} /> {validationErrors.initialTokens}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Notification & Account Settings */}
          <div className="modal-form-section">
            <div className="modal-section-title">
              <Mail size={15} />
              <span>3. Notification & Account Settings</span>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="sub-email">Account Email</label>
                <input
                  id="sub-email"
                  type="email"
                  placeholder="e.g. creative.team@company.com"
                  value={formData.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="form-group col-span-2">
                <label>Renewal reminder emails · Up to 2</label>
                {recipientEmails.map((email,index)=><div key={index} style={{display:'flex',gap:8,marginBottom:8}}><input type="email" aria-label={`Reminder email ${index+1}`} placeholder={`Recipient ${index+1}`} value={email} disabled={isSaving} onChange={event=>setRecipientEmails(current=>current.map((value,i)=>i===index?event.target.value:value))}/><button type="button" className="btn btn-outline" disabled={isSaving||!email} onClick={()=>setRecipientEmails(current=>current.map((value,i)=>i===index?'':value))}>Remove</button></div>)}
                <small>Save changes to add, replace or remove recipients. Clearing both stops reminder emails; the account email stays unchanged. Automatic checks run daily at 10:30 PM Myanmar time, including overdue Active subscriptions until renewed or disabled.</small>
                <label><input type="checkbox" checked={autoReminderEnabled} onChange={event=>setAutoReminderEnabled(event.target.checked)} disabled={isSaving}/> Automatic daily renewal email</label>
                {subscription?.lastAutoReminder&&<p>Daily reminder: {subscription.lastAutoReminder.day} · {subscription.lastAutoReminder.status} {subscription.lastAutoReminder.error||''}</p>}
                {subscription?.lastReminder?.acceptedAt&&<p>Last provider acceptance: {new Date(subscription.lastReminder.acceptedAt).toLocaleString()} · {(subscription.lastReminder.recipients||[]).join(', ')}. Inbox delivery not confirmed.</p>}
                {subscription?.lastReminder?.error&&<p role="alert">Last attempt failed: {subscription.lastReminder.error}</p>}
                {subscription&&<button type="button" className="btn btn-outline" disabled={emailSending||isSaving} onClick={async()=>{setEmailSending(true);setEmailStatus('');try{const result=await sendEmailReminder(subscription,0);setEmailStatus(result.message)}catch(error){setEmailStatus(error.message)}finally{setEmailSending(false)}}}>{emailSending?'Sending…':'Send reminder to saved emails'}</button>}
                {emailStatus&&<p role="status">{emailStatus}</p>}
              </div>

              <div className="form-group col-span-2">
                <label htmlFor="sub-alert-days">Alert Window Before Expiry (Days)</label>
                <input
                  id="sub-alert-days"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="7"
                  value={formData.alertDays}
                  onChange={(e) => handleChange('alertDays', e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>
          </div>

          {/* Section 4: Procurement Reference */}
          <div className="modal-form-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <div className="modal-section-title">
              <FileText size={15} />
              <span>4. Notes & Procurement Reference</span>
            </div>
            <div className="form-group">
              <label htmlFor="sub-notes">Purchase / Billing Note</label>
              <input
                id="sub-notes"
                type="text"
                placeholder="e.g. Purchase Order #KBZ-2026-08 / Credit Card ****4242"
                value={formData.purchaseNote}
                onChange={(e) => handleChange('purchaseNote', e.target.value)}
                disabled={isSaving}
              />
            </div>
            <div className="form-grid"><label className="form-group">Invoice Period<select value={formData.invoicePeriod} onChange={(e) => handleChange('invoicePeriod', e.target.value)}><option value="">Select</option><option>Monthly</option><option>Yearly</option></select></label><label className="form-group">Invoice Month<input type="month" value={formData.invoiceMonth} onChange={(e) => handleChange('invoiceMonth', e.target.value)} /></label><label className="form-group col-span-2">Google Drive Invoice / Payslip Link<input type="url" placeholder="https://drive.google.com/file/d/... or /drive/folders/..." value={formData.invoiceDriveUrl} onChange={(e) => handleChange('invoiceDriveUrl', e.target.value)} /><small>Invoice/Payslip ကို Google Drive ထဲသိမ်းပြီး Share link ထည့်ပါ။ Restricted link လည်း အသုံးပြုနိုင်ပြီး access ရှိသူသာ ဖွင့်နိုင်ပါမယ်။</small></label></div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSaving}
            >
              {isSaving ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Saving...
                </>
              ) : (
                'Save Subscription'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
