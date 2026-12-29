import {EmailLinkLogin} from './EmailLinkLogin';
import {incomingEmailSignInToken} from '../utils/emailSignInLink';
import {startAuthentication} from '@simplewebauthn/browser';
import {authRequest,adminAuthRequest} from '../services/secureFetch';
import {acceptSession,connectPortalSession} from '../services/authService';
import QRCode from 'qrcode';
import {RequestPasswordReset} from './RequestPasswordReset';
import {PasswordResetForm} from './PasswordResetForm';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { Lock, Mail, ShieldAlert, ArrowRight, Loader2 } from 'lucide-react';

// Admin sessions belong to the canonical domain, including when staff open the Render origin.
const ADMIN_SIGN_IN_URL = 'https://brand.kbzmarcomm.com/admin';

export function LoginPage({initialResetToken = '', onResetExit = ()=>{}}) {
  const { login } = useAuth();
  const [emailLinkMode,setEmailLinkMode]=useState(false);
  const [provider,setProvider]=useState(import.meta.env.VITE_ADMIN_AUTH_PROVIDER || null);
  useEffect(()=>{
    let active=true;
    authRequest('provider',null,'GET').then(data=>{
      if(active && ['local','cloudflare'].includes(data.provider)){setProvider(data.provider);setEmailLinkMode(Boolean(data.emailLinkLogin||data.emailLinkAvailable));}
    }).catch(()=>{if(active)setProvider(current=>current || 'unavailable');});
    return ()=>{active=false;};
  },[]);
  const [staffSignIn,setStaffSignIn]=useState(false);
  const [stage,setStage]=useState(null),[code,setCode]=useState(''),[recovery,setRecovery]=useState(false),[setup,setSetup]=useState(null),[qr,setQr]=useState(''),[codes,setCodes]=useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [resetPassword, setResetPassword] = useState(false);
  const [requestReset, setRequestReset] = useState(false);

  const handlePasskey = async () => {
    setError('');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())){setError('Enter your Work Email before using a passkey.');return;}
    setIsLoading(true);
    try{
      if(window.location.origin!=='https://brand.kbzmarcomm.com'){window.location.assign(ADMIN_SIGN_IN_URL);return;}
      const config=await adminAuthRequest('config',null,'GET');
      if(config.turnstileSiteKey){window.location.assign(ADMIN_SIGN_IN_URL);return;}
      const account=email.trim().toLowerCase();
      const result=await adminAuthRequest('passkeys/login/options',{email:account});
      const credential=await startAuthentication({optionsJSON:result.options});
      const verified=await adminAuthRequest('passkeys/login/verify',{email:account,credential});
      if(!verified.mfaRequired)throw Error('Passkey verification did not complete. Try again.');
      setPassword('');setCode('');setRecovery(false);setStage({enrollmentRequired:false,method:'passkey'});
    }catch(error){setError(error.name==='NotAllowedError'?'Passkey sign-in was cancelled or no matching passkey was found. Use the device or password manager where you saved this account’s passkey.':error.message || 'Passkey sign-in failed. Try your password.');}
    finally{setIsLoading(false);}
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if(provider==='cloudflare' && !staffSignIn){
        if(stage?.complete){await connectPortalSession();}
        else if(!stage){
          if(window.location.origin!=='https://brand.kbzmarcomm.com'){setPassword('');window.location.assign(ADMIN_SIGN_IN_URL);return;}
          const config=await adminAuthRequest('config',null,'GET');
          if(config.turnstileSiteKey){window.location.assign(ADMIN_SIGN_IN_URL);return;}
          const result=await adminAuthRequest('login',{email:email.trim().toLowerCase(),pin:password});setPassword('');
          const enrollmentRequired=Boolean(result.mfaSetupRequired);setStage({enrollmentRequired});
          if(enrollmentRequired){const s=await adminAuthRequest('mfa/setup',{});setSetup(s);setQr(await QRCode.toDataURL(s.setupUri));}
        }else{const result=await adminAuthRequest('mfa/verify',{code});setCode('');if(result.recoveryCodes)setCodes(result.recoveryCodes);else {setStage({complete:true});await connectPortalSession();}}
      }else if(stage){const data=await authRequest(stage.enrollmentRequired?'mfa/enroll':'mfa/verify',recovery?{recoveryCode:code}:{code});if(data.recoveryCodes){setCodes(data.recoveryCodes);setPassword('');}else acceptSession(data);}
      else {const data=await login(email,password);setPassword('');if(data.mfaRequired){setStage(data);if(data.enrollmentRequired){const s=await authRequest('mfa/setup');setSetup(s);setQr(await QRCode.toDataURL(s.uri));}}}
    } catch (err) {
      setError(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  if(emailLinkMode||incomingEmailSignInToken)return <EmailLinkLogin initialToken={incomingEmailSignInToken} provider={provider}/>;
  return (
    <div className="login-screen">
      
      <div className="login-card surface-light">
        <div className="login-header">
          <div className="login-logo-wrap">
            <img
              src="/images/Logo_Lockup-01.png"
              alt="KBZ Bank & KBZPay Logo"
              className="login-logo-img"
            />
          </div>
          <h2>Creative Hub</h2>
          <p>Marcomms Portal</p>
        </div>

        {!provider ? <p role="status">Loading sign-in options…</p> : provider==='unavailable' ? <div><p>Unable to load sign-in options. Please reload or open Admin sign-in.</p><a className="btn btn-primary" href={ADMIN_SIGN_IN_URL}>Open Portal · Admin sign-in</a></div> : <>
        {provider==='cloudflare' && !stage && <button type="button" className="btn" onClick={()=>{setStaffSignIn(!staffSignIn);setError('');setPassword('');}}>{staffSignIn?'Admin sign-in':'Staff sign-in'}</button>}
        {error && (
          <div className="login-error-box">
            <ShieldAlert size={16} />
            <span>{error}</span>
          </div>
        )}

        {initialResetToken?<PasswordResetForm initialToken={initialResetToken} onBack={onResetExit}/>:requestReset?<RequestPasswordReset onBack={()=>setRequestReset(false)}/>:resetPassword?<PasswordResetForm onBack={()=>setResetPassword(false)}/>:codes.length>0?<div><h3>Save your recovery codes</h3><p>Shown once. Store offline. Each code works once.</p><pre>{codes.join('\n')}</pre><button onClick={async()=>{try{const data=await authRequest('state',null,'GET');acceptSession(data);setCodes([]);}catch(err){setError(err.message || 'Unable to connect. Please retry.');}}}>I saved my codes · Continue</button></div>:<form onSubmit={handleSubmit} className="login-form">
          {!stage&&<><div className="form-group">
            <label>Work Email</label>
            <div className="input-icon-wrap">
              <Mail size={16} className="input-icon" />
              <input
                type="email"
                required
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Password</label>
            <div className="input-icon-wrap">
              <Lock size={16} className="input-icon" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>

          </>}
          {stage?.complete?<p>Your Admin sign-in is verified. Connecting to the Portal… You do not need to enter your authenticator code again.</p>:stage&&<div><h3>{stage.enrollmentRequired?'Set up authenticator MFA':'Verify your sign-in'}</h3>
          {!stage.enrollmentRequired&&<p>{stage.method==='passkey'?'Passkey verified. ':''}Enter the current 6-digit code from your authenticator app. This is separate from your passkey or email.</p>}
          {setup&&<><p>Scan with your authenticator app, or enter the setup key manually.</p><img src={qr} alt="Authenticator enrollment QR code" /><p><code>{setup.secret}</code></p></>}
          <label>{recovery?'One-time recovery code':'Authenticator code'}<input required inputMode={recovery?'text':'numeric'} autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)} /></label>
          {!stage.enrollmentRequired&&<button className="btn" type="button" disabled={isLoading} onClick={()=>{setRecovery(!recovery);setCode('');}}>{recovery?'Use authenticator':'Use recovery code'}</button>}
          <button className="btn" type="button" disabled={isLoading} onClick={()=>{setStage(null);setCode('');setRecovery(false);setSetup(null);setQr('');setError('');}}>Back to sign in</button>
          <p>If you have lost both factors, contact an authorized Super Admin for identity-verified recovery.</p></div>}
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '8px', padding: '12px' }}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" /> {stage?.complete?'Connecting to Portal…':'Authenticating…'}
              </>
            ) : (
              <>
                {stage?.complete?'Retry Portal connection':stage?'Verify and continue':'Sign In to Dashboard'} <ArrowRight size={16} />
              </>
            )}
          </button>
          {stage?.complete&&<button type="button" className="btn" disabled={isLoading} onClick={()=>{setStage(null);setError('');setPassword('');setCode('');}}>Back to sign in</button>}
        </form>}
        {provider==='cloudflare'&&!staffSignIn&&!stage&&!initialResetToken&&!requestReset&&!resetPassword&&<div><button className="btn" type="button" disabled={isLoading} onClick={handlePasskey}>Sign in with passkey</button><p>Use your saved passkey instead of your password. Authenticator MFA is still required.</p></div>}
        {!resetPassword && !requestReset && !initialResetToken && !stage && <><button type="button" className="btn" onClick={()=>{setPassword('');setError('');provider==='cloudflare'&&!staffSignIn?window.location.assign(ADMIN_SIGN_IN_URL):setRequestReset(true);}}>Reset password</button>{(provider!=='cloudflare'||staffSignIn)&&<button type="button" className="btn" onClick={()=>{setPassword('');setError('');setResetPassword(true);}}>Operator recovery code</button>}</>}
        </>}
      </div>
    </div>
  );
}
