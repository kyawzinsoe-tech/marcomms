import React, {useState} from 'react';
import {authRequest} from '../services/secureFetch';

export function PasswordResetForm({onBack, initialToken = ''}) {
  const [resetToken, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (password !== confirm) {setMessage('Passwords do not match.'); return;}
    setBusy(true); setMessage('');
    try {
      const data = await authRequest(initialToken ? 'password-reset/confirm' : 'password-reset', {resetToken, password});
      window.dispatchEvent(new CustomEvent('marcomms:session-expired'));
      setDone(true); setToken(''); setMessage(data.message);
    } catch (error) {setMessage(error.message || 'Password reset failed. Try again later.');}
    finally {if (!initialToken) setToken(''); setPassword(''); setConfirm(''); setBusy(false);}
  }
  return <form onSubmit={submit} className="login-form">
    <h3>{initialToken ? 'Set your new password' : 'Operator password reset'}</h3>
    <p>{initialToken ? 'This email link expires in 15 minutes and works once.' : 'Use the one-time code created privately by the portal owner in Render.'} Authenticator verification applies when required for your role.</p>
    {message && <p role="status">{message}</p>}
    {!done && <>
      {!initialToken && <label className="form-group">One-time reset code<input type="password" autoComplete="off" required value={resetToken} onChange={e=>setToken(e.target.value)} disabled={busy}/></label>}
      <label className="form-group">New password<input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label>
      <label className="form-group">Confirm new password<input type="password" autoComplete="new-password" minLength={12} required value={confirm} onChange={e=>setConfirm(e.target.value)} disabled={busy}/></label>
      <button className="btn btn-primary" disabled={busy}>{busy?'Resetting…':'Reset password'}</button>
    </>}
    <button className="btn" type="button" disabled={busy} onClick={onBack}>Back to sign in</button>
  </form>;
}
