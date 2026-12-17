import React,{useEffect,useState,useCallback} from 'react';
import {startRegistration} from '@simplewebauthn/browser';
import {adminSecurityRequest as api} from '../services/adminSecurityService';
const box={padding:20,border:'1px solid var(--border-default)',borderRadius:12,background:'var(--bg-surface)',color:'var(--text-primary)'};
const grid={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:20};
const Field=({label,...props})=><label className="form-group">{label}<input className="form-control" required {...props}/></label>;
const Code=()=> <Field label="Fresh authenticator code" name="code" autoComplete="one-time-code" inputMode="numeric"/>;
const date=value=>value?new Date(Number(value)).toLocaleString():'—';
export function CloudflareAdminSecurity(){
 const [recoveryCodes,setRecoveryCodes]=useState([]);
 const [session,setSession]=useState(null),[passkeys,setPasskeys]=useState([]),[admins,setAdmins]=useState([]),[sessions,setSessions]=useState({active:[],history:[]}),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[signInRequired,setSignInRequired]=useState(false);
 const load=useCallback(async()=>{
  const identity=await api('session');setSession(identity);
  const [keys,devices]=await Promise.all([api('passkeys'),api('sessions')]);setPasskeys(keys.passkeys || []);setSessions(devices);
  if(identity.role==='super_admin')setAdmins((await api('admins')).rows || []);
 },[]);
 useEffect(()=>{load().catch(e=>setMessage(e.message));},[load]);
 async function submit(event,action){
  event.preventDefault();const form=event.currentTarget;if(busy)return;
  const values=Object.fromEntries(new FormData(form));setBusy(true);setMessage('');
  try{const result=await action(values);if(result?.recoveryCodes)setRecoveryCodes(result.recoveryCodes);setMessage(result?.message || 'Security settings updated.');if(result?.signInRequired)setSignInRequired(true);else await load();}
  catch(e){setMessage(e.message);}finally{form.reset();setBusy(false);}
 }
 return <section className="admin-security" aria-label="Admin account security" style={{display:'grid',gap:20}}>
 <p>Manage Admin security here. Authenticator MFA remains required. Sensitive changes require a fresh authenticator code.</p>
 <p role="status" aria-live="polite">{message}</p>
 {signInRequired?<a className="btn btn-primary" href="/admin">Sign in with your new password</a>:!session?<p>Loading Admin security…</p>:<>
 <section style={box}><h3>Authenticator MFA and recovery codes</h3><p>Authenticator MFA: Enabled. Use a new app code if you just used the previous code to sign in.</p>
 <form onSubmit={e=>submit(e,values=>api('mfa/recovery','POST',values))}><Code/><p>Replacing codes immediately invalidates your previous recovery codes.</p><button className="btn btn-primary" disabled={busy}>Replace recovery codes</button></form>
 {recoveryCodes.length>0&&<div><p>Shown once. Save privately before leaving this page.</p><pre>{recoveryCodes.join('\n')}</pre><button className="btn btn-outline" type="button" onClick={()=>setRecoveryCodes([])}>I saved these recovery codes</button></div>}
 </section>
 <div style={grid}>
 <form style={box} onSubmit={e=>submit(e,async values=>{const result=await api('password','PATCH',values);return {...result,signInRequired:true,message:'Password updated. Sign in again with your new password to continue.'};})}>
 <h3>Change password</h3><p>Other signed-in sessions will be revoked.</p>
 <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password"/>
 <Field label="New password" name="newPassword" type="password" minLength={12} autoComplete="new-password"/>
 <Field label="Confirm new password" name="confirmPassword" type="password" minLength={12} autoComplete="new-password"/>
 <button className="btn btn-primary" disabled={busy}>Change password</button></form>
 <section style={box}><h3>Passkeys</h3><p>Authenticator MFA: Enabled</p>
 {passkeys.length===0&&<p>No passkeys registered.</p>}
 {passkeys.map(key=><form key={key.id} onSubmit={e=>submit(e,values=>api('passkeys/remove','POST',{...values,id:key.id}))}>
 <p>{key.label} · {key.rpId}</p><Code/><button className="btn btn-outline" disabled={busy}>Remove {key.label}</button></form>)}
 <form onSubmit={e=>submit(e,async values=>{const {options}=await api('passkeys/registration/options','POST',values);const credential=await startRegistration({optionsJSON:options});return api('passkeys/registration/verify','POST',{credential});})}>
 <Code/><button className="btn btn-primary" disabled={busy}>Add passkey</button></form></section>
 </div>
 {session.role==='super_admin'&&<section style={box}><h3>Admin accounts and MFA recovery</h3>
 <p>Create an Admin invitation, send a password reset link, or reset another Admin’s MFA after verifying their identity. Portal roles and menu access are assigned below.</p>
 <ul>{admins.map(admin=><li key={admin.email}>{admin.email} · {admin.role} · {admin.scope || 'All Portal administration'} · MFA {admin.mfaEnabledAt?'enrolled':'enrollment required'}</li>)}</ul>
 <form onSubmit={e=>submit(e,values=>values.action==='reset-mfa'?api('mfa/reset','POST',{email:values.email,code:values.code}):api('admins','POST',values))}>
 <div style={grid}><Field label="Corporate email" name="email" type="email" autoComplete="off"/>
 <label className="form-group">Action<select name="action" className="form-control"><option value="create">Invite Admin</option><option value="reset">Send password reset</option><option value="reset-mfa">Reset MFA and revoke sessions</option></select></label>
 <label className="form-group">Role<select name="role" className="form-control"><option value="admin">Admin</option><option value="super_admin">Super Admin</option></select></label>
 <Code/></div><input type="hidden" name="scope" value="portal"/><button className="btn btn-primary" disabled={busy}>Submit Admin action</button></form></section>}
 <section style={box}><h3>Admin active sessions</h3>
 <button type="button" className="btn btn-outline" disabled={busy} onClick={()=>load().catch(e=>setMessage(e.message))}>Refresh Admin sessions</button>
 {sessions.active.length===0&&<p>No active Admin sessions.</p>}
 {sessions.active.map(device=><form key={device.id} style={{borderTop:'1px solid var(--border-default)',paddingTop:12,marginTop:12}} onSubmit={e=>submit(e,values=>api('sessions','DELETE',{id:device.id,code:values.code}))}>
 <p>{device.email} · {device.browser} · {device.operatingSystem} · {device.deviceType}</p><p>Signed in: {date(device.signedInAt)} · Last active: {date(device.lastSeenAt)}</p>
 <Code/><button className="btn btn-outline" disabled={busy}>Revoke this Admin session</button></form>)}
 <details><summary>Admin sign-in history</summary><ul>{sessions.history.map((event,index)=><li key={index}>{event.email} · {event.browser} · {event.operatingSystem} · {date(event.signedInAt)}</li>)}</ul></details></section>
 </>}
 </section>;
}
