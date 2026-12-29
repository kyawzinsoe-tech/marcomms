import {toDataURL} from 'qrcode';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const sections = ['login','mfa','codes','reset','email-confirm','dashboard'];
function show(section: string) { for (const id of sections) el(id).hidden = id !== section; }
function message(text: string) { el('message').textContent = text; }
function values(form: HTMLFormElement) { return Object.fromEntries(new FormData(form).entries()); }
async function api(path: string, method = 'GET', body?: unknown): Promise<any> {
  const proof = method==='GET' ? null : await fetch('/api/admin/csrf',{credentials:'same-origin'}).then(r=>r.json()) as {csrfToken?:string}|null;
  const response = await fetch('/api/admin/' + path, { method, credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(proof?.csrfToken ? {'X-CSRF-Token':proof.csrfToken} : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) });
  const data: any = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
function form(id: string, fn: (data: Record<string, FormDataEntryValue>, form: HTMLFormElement) => Promise<void>) {
  const f = el<HTMLFormElement>(id);
  f.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = f.querySelector('button') as HTMLButtonElement;
    button.disabled = true; message('');
    try { await fn(values(f), f); } catch (e) { message(e instanceof Error ? e.message : 'Request failed.'); }
    finally { button.disabled = false; }
  });
}
function click(id: string, fn: () => Promise<void> | void) {
  el(id).addEventListener('click', async () => {
    message('');
    try { await fn(); } catch (e) { message(e instanceof Error ? e.message : 'Request failed.'); }
  });
}
let emailLogin=false;
let setup = false;
let turnstileToken = '';
let widget: string | undefined;
type Turnstile = { render: (target: string, config: object) => string; reset: (id?: string) => void };
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;
async function initTurnstile() {
  const config = await api('config');
  emailLogin=Boolean(config.emailLinkLogin);
  const password=el<HTMLFormElement>('login-form').elements.namedItem('password') as HTMLInputElement;password.required=!emailLogin;password.closest('label')!.hidden=emailLogin;
  el<HTMLButtonElement>('login-form').querySelector('button')!.textContent=emailLogin?'Email sign-in link':'Sign in to Dashboard';
  el('passkey-signin').hidden=emailLogin;el('forgot-form').closest('details')!.hidden=emailLogin;
  if (!config.turnstileSiteKey) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => resolve(); script.onerror = () => reject(new Error('Security verification failed.'));
    document.head.appendChild(script);
  });
  widget = turnstile()?.render('#turnstile', { sitekey: config.turnstileSiteKey, action: 'admin_login',
    callback: (token: string) => { turnstileToken = token; },
    'expired-callback': () => { turnstileToken = ''; } });
}
function resetWidget() { turnstileToken = ''; if (widget) turnstile()?.reset(widget); }
async function mfaStage(isSetup: boolean) {
  setup = isSetup;
  el('mfa-title').textContent = setup ? 'Set up authenticator' : 'Verify MFA';
  el('mfa-help').textContent = setup ? 'Add the secret to your authenticator app, then enter its current code.' :
    'Enter your authenticator code or a saved recovery code.';
  el('mfa-secret').textContent = '';
  el<HTMLImageElement>('mfa-qr').removeAttribute('src');el('mfa-qr').hidden=true;
  el<HTMLFormElement>('mfa-form').reset();
  if (setup) {
    const data = await api('mfa/setup', 'POST', {});
    el('mfa-secret').textContent = 'Manual setup key: '+data.secret;
    el<HTMLImageElement>('mfa-qr').src=await toDataURL(data.setupUri,{width:220});el('mfa-qr').hidden=false;
  }
  show('mfa');
}
async function dashboard() {
  await api('session');
  const params=new URLSearchParams(location.search);
  const destination=params.get('next')==='brand-identity'?'/brand/identity':params.get('next')==='brand-colours'?'/brand/identity/colors':null;
  const brand=params.get('brand')||'';
  location.replace(destination?destination+(['kbz_bank','kbz_pay','kbz_comms'].includes(brand)?'?brand='+brand:''):location.pathname === '/admin/security' ? '/#user-management' : '/#dashboard');
}
async function listPasskeys() {
  const data = await api('passkeys');
  const list = el('passkey-list'); list.replaceChildren();
  for (const key of data.passkeys) {
    const li = document.createElement('li');
    li.textContent = key.label + ' · ' + key.rpId + ' ';
    const button = document.createElement('button'); button.textContent = 'Remove';
    button.onclick = async () => {
      const code = window.prompt('Enter a fresh authenticator code to remove this passkey:');
      if (!code) return;
      try { await api('passkeys/remove', 'POST', { id: key.id, code }); await listPasskeys(); message('Passkey removed.'); }
      catch (e) { message(String(e)); }
    };
    li.appendChild(button); list.appendChild(li);
  }
}
async function listAdmins() {
  const data = await api('admins'); const list = el('admin-list'); list.replaceChildren();
  for (const row of data.rows) { const li = document.createElement('li'); li.textContent = row.email + ' · ' + row.role + (row.scope ? ' · ' + row.scope : ''); list.appendChild(li); }
}
form('login-form', async (data, f) => {
  try {
    if(emailLogin){const result=await api('email-link/request','POST',{email:data.email,turnstileToken});message(result.message);return;}
    const result = await api('login', 'POST', { email: data.email, pin: data.password, turnstileToken });
    f.reset(); await mfaStage(Boolean(result.mfaSetupRequired));
  } finally { resetWidget(); }
});
form('forgot-form', async (data, f) => { const r = await api('forgot-password','POST',data); f.reset(); message(r.message); });
form('mfa-form', async (data, f) => {
  const result = await api('mfa/verify','POST',data); f.reset();
  if (result.recoveryCodes) { el('recovery-codes').textContent = result.recoveryCodes.join('\n'); show('codes'); }
  else await dashboard();
});
click('passkey-signin', async () => {
  const emailInput = el<HTMLFormElement>('login-form').elements.namedItem('email') as HTMLInputElement;
  if (!emailInput.reportValidity()) return;
  const email=emailInput.value.trim();
  const button=el<HTMLButtonElement>('passkey-signin');button.disabled=true;
  try {
    const {options}=await api('passkeys/login/options','POST',{email,turnstileToken});
    const credential=await startAuthentication({optionsJSON:options});
    await api('passkeys/login/verify','POST',{email,credential});
    el<HTMLFormElement>('login-form').reset();
    await mfaStage(false);
  } finally {button.disabled=false;resetWidget();}
});
click('back-login', () => { show('login'); });
click('codes-done', async () => { el('recovery-codes').textContent = ''; await dashboard(); });
click('logout', async () => { await api('session','DELETE'); location.assign('/admin'); });
form('password-form', async (data, f) => { const r = await api('password','PATCH',data); f.reset(); message(r.message); });
form('passkey-form', async (data, f) => {
  const { options } = await api('passkeys/registration/options','POST',data);
  const credential = await startRegistration({ optionsJSON: options });
  await api('passkeys/registration/verify','POST',{ credential }); f.reset(); await listPasskeys(); message('Passkey added.');
});
form('admin-form', async (data, f) => {
  const r = data.action === 'reset-mfa'
    ? await api('mfa/reset','POST',{ email: data.email, code: data.code })
    : await api('admins','POST',data);
  f.reset(); await listAdmins(); message(r.message);
});
form('revoke-session-form',async(data,f)=>{const r=await api('sessions','DELETE',data);f.reset();message(r.message);el('session-list').textContent=JSON.stringify(await api('sessions'),null,2);});
click('load-sessions', async () => { el('session-list').textContent = JSON.stringify(await api('sessions'), null, 2); });

async function init() {
  if(location.pathname==='/admin/email-sign-in'){
    const token=new URLSearchParams(location.hash.slice(1)).get('token')||'';history.replaceState(null,'','/admin/email-sign-in');show('email-confirm');
    el<HTMLButtonElement>('email-confirm-button').disabled=!/^[A-Za-z0-9_-]{43}$/.test(token);
    if(!token)message('Request a fresh sign-in email.');
    click('email-confirm-button',async()=>{const button=el<HTMLButtonElement>('email-confirm-button');button.disabled=true;try{const result=await api('email-link/consume','POST',{token});await mfaStage(Boolean(result.mfaSetupRequired));}catch(e){message(e instanceof Error?e.message:'Unable to verify link.');} });
    return;
  }
  if (location.pathname === '/admin/reset') {
    const token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
    history.replaceState(null, '', '/admin/reset');
    show('reset');
    if (!token) message('This reset link is invalid. Request a new link.');
    el<HTMLFormElement>('reset-form').hidden = !token;
    form('reset-form', async (data, f) => {
      const r = await api('recover-password','POST',{ ...data, token }); f.reset(); f.hidden = true; message(r.message);
    });
    return;
  }
  try { await dashboard(); return; } catch { show('login'); }
  try {
    const challenge = await api('mfa/challenge');
    if (challenge.active) await mfaStage(challenge.stage === 'setup');
  } catch { /* Start at sign in. */ }
  await initTurnstile();
}
void init().catch(e => message(String(e)));
