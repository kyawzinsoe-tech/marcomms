// Authentication material lives exclusively in the HttpOnly server cookie.
let csrfToken = '';
export const setCsrfToken = value => { csrfToken = value || ''; };
export async function secureFetch(input, init = {}) {
  const url = typeof input === 'string' ? input : input.url;
  const parsed = new URL(url, window.location.origin);
  if (parsed.origin !== window.location.origin || !parsed.pathname.startsWith('/api/')) return globalThis.fetch(input, init);
  const headers = new Headers(init.headers || {});
  headers.delete('Authorization');
  if (!['GET','HEAD','OPTIONS'].includes((init.method || 'GET').toUpperCase())) headers.set('X-CSRF-Token', csrfToken);
  const response=await globalThis.fetch(input, { ...init, headers, credentials:'same-origin' });
  if(response.status===401 && !parsed.pathname.startsWith('/api/auth/'))window.dispatchEvent(new CustomEvent('marcomms:session-expired'));
  return response;
}
export async function authRequest(path, body, method='POST') {
  const res=await secureFetch(`/api/auth/${path}`,{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const data=await res.json().catch(()=>({}));if(!res.ok){const error=new Error(data.error || 'Request failed.');error.status=res.status;throw error;}
  if(data.csrfToken)setCsrfToken(data.csrfToken);return data;
}
