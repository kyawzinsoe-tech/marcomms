import React, {useState} from 'react';
import {authRequest} from '../services/secureFetch';
export function RequestPasswordReset({onBack}) {
  const [email,setEmail]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function submit(event) {
    event.preventDefault();setBusy(true);setMessage('');
    try {const result=await authRequest('password-reset/request',{email});setMessage(result.message);}
    catch(error){setMessage(error.message || 'Unable to request reset. Try again later.');}
    finally {setBusy(false);}
  }
  return <form className="login-form" onSubmit={submit}>
    <h3>Reset your password</h3>
    <p>Enter your Work Email. We will send a link that works once and expires in 15 minutes.</p>
    <label className="form-group">Work Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label>
    {message && <p role="status">{message}</p>}
    <button className="btn btn-primary" disabled={busy}>{busy?'Requesting…':'Send reset link'}</button>
    <button className="btn" type="button" onClick={onBack} disabled={busy}>Back to sign in</button>
  </form>;
}
