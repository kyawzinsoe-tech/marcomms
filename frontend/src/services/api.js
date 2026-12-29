import { secureFetch } from './secureFetch';
import {canOpenMenu} from '../utils/menuAccess';
import { hasSession, getCurrentUser } from './authService';
import { fetchWithRetry } from '../utils/fetchWithRetry';

const STORAGE_KEY = 'creativeHubDashboardV3';
const LEGACY_KEYS = ['creativeHubDashboardV2', 'creativeSubscriptionDashboardV1'];

export const DEMO_DATA = {
  reportMonth: '2026-08',
  subscriptions: [
    {
      id: 's1',
      product: 'Magnific',
      tool: 'AI + Photo Download',
      plan: 'Yearly',
      status: 'Inactive',
      start: '2026-08-19',
      expiry: '',
      cost: '',
      email: 'creative.team1010@gmail.com',
      reminderEmail: '',
      alertDays: 7,
      initialTokens: '',
      purchaseNote: '',
      archived: false
    },
    {
      id: 's2',
      product: 'Magnific',
      tool: 'AI + Photo Download',
      plan: 'Yearly',
      status: 'Inactive',
      start: '2026-08-19',
      expiry: '',
      cost: '',
      email: 'creative.team.kbz999@gmail.com',
      reminderEmail: '',
      alertDays: 7,
      initialTokens: '',
      purchaseNote: '',
      archived: false
    },
    {
      id: 's3',
      product: 'ChatGPT',
      tool: 'AI + Content Creation',
      plan: 'Monthly',
      status: 'Active',
      start: '2026-08-19',
      expiry: '2026-09-19',
      cost: '24',
      email: 'creative.team.kbz111@gmail.com',
      reminderEmail: '',
      alertDays: 7,
      initialTokens: '',
      purchaseNote: '',
      archived: false
    }
  ],
  tokenEntries: []
};

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeData(data) {
  const d = data || JSON.parse(JSON.stringify(DEMO_DATA));
  const reportMonth = d.reportMonth || new Date().toISOString().slice(0, 7);
  
  const subscriptions = (d.subscriptions || []).map((x) => ({
    id: x.id || x._id || generateId('sub'),
    product: x.product || '',
    tool: x.tool || '',
    plan: x.plan || 'Monthly',
    status: x.status || 'Active',
    start: x.start || x.startDate || '',
    expiry: x.expiry || x.expireDate || '',
    cost: x.cost !== undefined && x.cost !== null ? String(x.cost) : '',
    email: x.email || '',
    reminderEmail: x.reminderEmail || '',
    alertDays: Number(x.alertDays ?? 7),
    initialTokens: x.initialTokens !== undefined && x.initialTokens !== null ? String(x.initialTokens) : '',
    purchaseNote: x.purchaseNote || '',
    hasPassword: !!x.hasPassword,
    invoice: x.invoice || null,
    invoiceDriveUrl: x.invoiceDriveUrl || '',
    invoicePeriod: x.invoicePeriod || '',
    invoiceMonth: x.invoiceMonth || '',
    archived: !!x.archived
  }));

  const tokenEntries = (d.tokenEntries || []).map((x) => ({
    id: x.id || x._id || generateId('tok'),
    date: x.date || '',
    account: x.account || '',
    businessUnit: x.businessUnit || '',
    project: x.project || '',
    tokens: Number(x.tokens || 0),
    cost: x.cost !== undefined && x.cost !== null ? String(x.cost) : '',
    notes: x.notes || '',
    archived: !!x.archived
  }));

  return { reportMonth, subscriptions, tokenEntries };
}

export function handleApiResponse(response) {
  if (response && response.status === 401) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('marcomms:session-expired', {
        detail: { message: 'Your session has expired. Please sign in again.' }
      }));
    }
  }
  return response;
}

export async function fetchDashboardData() {
  const token = hasSession();
  const profile = getCurrentUser();
  const mask = value => ({...value,subscriptions:canOpenMenu(profile,'subscriptions') ? value.subscriptions : canOpenMenu(profile,'alerts') ? (value.subscriptions || []).map(({id,product,tool,status,expiry,alertDays,email,reminderEmail,archived})=>({id,product,tool,status,expiry,alertDays,email,reminderEmail,archived})) : canOpenMenu(profile,'tokens') ? (value.subscriptions || []).map(({id,product,tool,initialTokens,archived})=>({id,product,tool,initialTokens,archived})) : [],tokenEntries:canOpenMenu(profile,'tokens') ? value.tokenEntries : []});

  // 1. Try Backend API
  if (token) {
    try {
      const [subRes, tokRes] = await Promise.all([
        (['subscriptions','alerts','tokens'].some(menu=>canOpenMenu(profile,menu)) ? fetchWithRetry(canOpenMenu(profile,'subscriptions') ? '/api/subscriptions' : '/api/navigation-data?for='+ (canOpenMenu(profile,'alerts') ? 'alerts' : 'tokens'), {
          headers: { }
        }).then(handleApiResponse) : Promise.resolve({ok:true,json:async()=>({subscriptions:[]})})),
        (canOpenMenu(profile,'tokens') ? fetchWithRetry('/api/tokens', {
          headers: { }
        }).then(handleApiResponse) : Promise.resolve({ok:true,json:async()=>({tokenEntries:[]})}))
      ]);

      if (subRes.ok && tokRes.ok) {
        const subData = await subRes.json();
        const tokData = await tokRes.json();

        const loaded = normalizeData({
          reportMonth: '2026-08',
          subscriptions: subData.subscriptions,
          tokenEntries: tokData.tokenEntries
        });

        localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded));
        return loaded;
      }
    } catch {
      // Offline fallback is intentional; avoid exposing network details in the browser console.
    }
  }

  // 2. Local Storage Cache / Migration
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeData(token ? mask(JSON.parse(raw)) : JSON.parse(raw));
    }

    for (const key of LEGACY_KEYS) {
      const old = localStorage.getItem(key);
      if (old) {
        const migrated = normalizeData(token ? mask(JSON.parse(old)) : JSON.parse(old));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch (error) {
    console.error('Error reading localStorage:', error);
  }

  return normalizeData(token ? mask(DEMO_DATA) : DEMO_DATA);
}

export async function fetchExecutiveSummary() {
  const token = hasSession();
  if (!token) throw new Error('Authentication required.');
  const response = await fetchWithRetry('/api/dashboard/summary', { headers: { } }).then(handleApiResponse);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to load live executive metrics.');
  return data;
}

export async function saveDashboardData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

    // Also sync to Backend API if user is authenticated
    const token = hasSession();
    if (token) {
      secureFetch('/api/backup/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'},
        // Subscription records use dedicated endpoints so encrypted credentials and
        // private invoice metadata can never be overwritten by a dashboard snapshot.
        body: JSON.stringify({ ...data, subscriptions: undefined })
      }).catch(() => {});
    }

    return { success: true };
  } catch (error) {
    console.error('Error saving dashboard state:', error);
    return { success: false, error };
  }
}

async function authenticatedJson(url, options = {}) {
  const token = hasSession();
  if (!token) throw new Error('Authentication required.');
  const response = await secureFetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json',  ...(options.headers || {}) }
  }).then(handleApiResponse);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data;
}

export async function saveSubscriptionRecord(formData, id) {
  const data = await authenticatedJson(id ? `/api/subscriptions/${id}` : '/api/subscriptions', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(formData)
  });
  return data.subscription;
}

export async function archiveSubscriptionRecord(id) {
  const data = await authenticatedJson(`/api/subscriptions/${id}/archive`, {
    method: 'PATCH',
    body: '{}'
  });
  return data.subscription;
}

export async function deleteSubscriptionRecord(id) {
  return authenticatedJson(`/api/subscriptions/${id}`, { method: 'DELETE' });
}

export async function uploadSubscriptionInvoice(subscriptionId, file, onProgress = () => {}) {
  onProgress('authorizing');
  const setup = await authenticatedJson(`/api/subscriptions/${subscriptionId}/invoice/upload`, {
    method: 'POST',
    body: JSON.stringify({ originalName: file.name, mimeType: file.type, fileSize: file.size })
  });
  onProgress('uploading');
  const upload = await secureFetch(setup.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type, 'x-amz-server-side-encryption': 'AES256', 'x-amz-meta-purpose': 'subscription-invoice' },
    body: file
  });
  if (!upload.ok) throw new Error('Invoice upload failed.');
  onProgress('verifying');
  const completed = await authenticatedJson(`/api/subscriptions/${subscriptionId}/invoice/complete`, { method: 'POST', body: '{}' });
  onProgress('complete');
  return completed.subscription;
}

export async function revealSubscriptionCredential(subscriptionId) {
  const data = await authenticatedJson(`/api/subscriptions/${subscriptionId}/credential/reveal`, { method: 'POST', body: '{}' });
  return data.password;
}

export async function renewSubscriptionRecord(sub,expiry){const data=await authenticatedJson(`/api/subscriptions/${sub.id}/renew`,{method:'POST',body:JSON.stringify({expiry,previousExpiry:sub.expiry})});return data.subscription;}

export async function saveTokenRecord(formData, id) {
  const data = await authenticatedJson(id ? `/api/tokens/${id}` : '/api/tokens', {
    method:id ? 'PUT' : 'POST', body:JSON.stringify(formData)
  });
  if (!data.tokenEntry?.id) throw new Error('The server did not confirm this entry. Please reload before retrying.');
  return data.tokenEntry;
}
export async function archiveTokenRecord(id) {
  return authenticatedJson(`/api/tokens/${id}/archive`, {method:'PATCH',body:'{}'});
}
export async function deleteTokenRecord(id) {
  return authenticatedJson(`/api/tokens/${id}`, {method:'DELETE'});
}
