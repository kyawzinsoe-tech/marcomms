import {reminderRecipients} from '../utils/reminderRecipients';
import { secureFetch } from './secureFetch';
import { hasSession } from './authService';
import { handleApiResponse } from './api';

export async function runDueReminders(){
 const response=await secureFetch('/api/reminders/run-due',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(handleApiResponse);
 const data=await response.json();if(!response.ok)throw new Error(data.error||'Unable to check due reminders.');return data;
}

/**
 * Dispatches an automated subscription renewal reminder email via the backend API & AWS SES.
 *
 * @param {Object} subscription - Subscription object
 * @param {number} daysDiff - Days remaining until expiry (negative if overdue)
 * @returns {Promise<{success: boolean, recipient: string, message: string}>}
 */
export async function sendEmailReminder(subscription, daysDiff) {
  const recipient = reminderRecipients(subscription).join(', ');
  if (!recipient) {
    throw new Error('Please configure an account or reminder email for this subscription first.');
  }

  const token = hasSession();
  if (!token) {
    throw new Error('Authentication required. Please sign in to dispatch reminder emails.');
  }

  const statusText = daysDiff < 0 ? 'Overdue' : 'Due Soon';
  const payload = {
    // Recipients and subscription details are resolved from the saved record by the server.
    product: subscription.product || 'Subscription',
    tool: subscription.tool || '',
    expiry: subscription.expiry || '',
    status: subscription.status || statusText,
    account: subscription.email || '—',
    days: Number(daysDiff),
    subscriptionId: subscription.id || subscription._id || undefined
  };

  const response = await secureFetch('/api/reminders/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'},
    body: JSON.stringify(payload)
  }).then(handleApiResponse);

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Failed to dispatch automated email reminder via backend.');
  }

  return {
    success: true,
    recipient,
    message: data.message || `Subscription renewal reminder sent to ${recipient}`
  };
}
