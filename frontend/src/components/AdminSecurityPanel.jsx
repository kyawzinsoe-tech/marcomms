import {CloudflareAdminSecurity} from './CloudflareAdminSecurity';
import React, {useState,useEffect} from 'react';
import {startRegistration,startAuthentication} from '@simplewebauthn/browser';
import {authRequest} from '../services/secureFetch';
export function AdminSecurityPanel(){
 const [provider,setProvider]=useState(null),[loadFailed,setLoadFailed]=useState(false);
 const [data,setData]=useState(null),[code,setCode]=useState(''),[message,setMessage]=useState(''),[codes,setCodes]=useState([]);
 const load=()=>authRequest('security',null,'GET').then(setData).catch(e=>setMessage(e.message));
 useEffect(()=>{
  let active=true;
  authRequest('provider',null,'GET').then(async result=>{
   if(!['cloudflare','local'].includes(result.provider))throw new Error('Security provider is unavailable.');
   if(!active)return;
   setProvider(result.provider);
   if(result.provider==='local'){
    const local=await authRequest('security',null,'GET');
    if(active)setData(local);
   }
  }).catch(e=>{if(active){setLoadFailed(true);setMessage(e.message);}});
  return ()=>{active=false;};
 },[]);
 const run=async fn=>{try{setMessage('');await fn();setCode('');await load();}catch(e){setMessage(e.message);}};
 return <details className="account-security" open={provider==='cloudflare' || loadFailed} style={{margin:'16px',padding:'16px',border:'1px solid var(--border-default)',color:'var(--text-primary)',borderRadius:12}}><summary>Account security · MFA, passkeys and sessions</summary>
 {provider==='cloudflare' && <CloudflareAdminSecurity/>}
 {!provider && !loadFailed && <p role="status">Loading account security…</p>}
 {loadFailed && <p>Security status could not be verified. Reload this page to retry.</p>}
 <p role="status">{message}</p>{provider==='local' && data && !loadFailed && <><p>Authenticator MFA: {data?.enabled?'Enabled':'Not enrolled'}. Passkeys add verification and do not replace authenticator MFA.</p>
 {provider==='local' && data && !loadFailed && <><label>Fresh authenticator code <input autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)} /></label>
 <button onClick={()=>run(async()=>{const d=await authRequest('mfa/recovery',{code});setCodes(d.recoveryCodes);})}>Replace recovery codes</button>
 {data?.passkeysAvailable&&<><button onClick={()=>run(async()=>{const options=await authRequest('passkeys/options',{purpose:'register',code});const response=await startRegistration({optionsJSON:options});await authRequest('passkeys/register',{response});setMessage('Passkey added.');})}>Add passkey</button>
 <button onClick={()=>run(async()=>{const options=await authRequest('passkeys/options',{purpose:'authenticate'});const response=await startAuthentication({optionsJSON:options});await authRequest('passkeys/verify',{response});setMessage('Passkey verified; authenticator MFA remains required.');})}>Test passkey</button></>}
 {codes.length>0&&<div><p>Save these codes now. Each works once. They will not be shown again.</p><pre>{codes.join('\n')}</pre><button onClick={()=>setCodes([])}>I saved these codes</button></div>}
 {data?.passkeys.map(p=><div key={p.id}>Passkey …{p.id.slice(-8)} <button onClick={()=>run(()=>authRequest(`passkeys/${encodeURIComponent(p.id)}`,{code},'DELETE'))}>Remove passkey</button></div>)}
 </>}
 <h3>Your sessions</h3>{data?.sessions.map(s=><div key={s.id}>{s.device} {s.isCurrent?'(this session)':''} <button onClick={()=>run(()=>authRequest(`security/sessions/${s.id}`,null,'DELETE'))}>Revoke</button></div>)}
 </>}
 </details>;
}
