import React, {useState} from 'react';
import {authRequest} from '../services/secureFetch';

export function PasswordResetForm({onBack}) {
  const [resetToken, setToken] = useState('');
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
      const data = await authRequest('password-reset', {resetToken, password});
      setDone(true); setMessage(data.message);
    } catch (error) {setMessage(error.message || 'Password reset failed. Try again later.');}
    finally {setToken(''); setPassword(''); setConfirm(''); setBusy(false);}
  }
  return <form onSubmit={submit} className="login-form">
    <h3>Reset Super Admin password</h3>
    <p>For kyawzin.soe@kbzbank.com. Use the one-time code created privately by the portal owner in Render. Authenticator verification is still required after reset.</p>
    {message && <p role="status">{message}</p>}
    {!done && <>
      <label className="form-group">One-time reset code<input type="password" autoComplete="off" required value={resetToken} onChange={e=>setToken(e.target.value)} disabled={busy}/></label>
      <label className="form-group">New password<input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label>
      <label className="form-group">Confirm new password<input type="password" autoComplete="new-password" minLength={12} required value={confirm} onChange={e=>setConfirm(e.target.value)} disabled={busy}/></label>
      <button className="btn btn-primary" disabled={busy}>{busy?'Resetting…':'Reset password'}</button>
    </>}
    <button className="btn" type="button" disabled={busy} onClick={onBack}>Back to sign in</button>
  </form>;
}
