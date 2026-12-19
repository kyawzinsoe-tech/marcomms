import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {startAuthentication} from '@simplewebauthn/browser';
import {LoginPage} from './LoginPage';
vi.mock('@simplewebauthn/browser',()=>({startAuthentication:vi.fn()}));
vi.mock('../context/useAuth',()=>({useAuth:()=>({login:vi.fn()})}));
vi.mock('../services/secureFetch',()=>({authRequest:vi.fn(),adminAuthRequest:vi.fn()}));
import {authRequest,adminAuthRequest} from '../services/secureFetch';
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('uses the server provider even when the build has no provider configured',async()=>{
 authRequest.mockResolvedValue({provider:'cloudflare'});render(<LoginPage/>);
 expect(await screen.findByPlaceholderText('name@company.com')).toBeTruthy();
 expect(screen.queryByRole('link',{name:'Open Portal · Admin sign-in'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Staff sign-in'}));
 expect(screen.getByRole('button',{name:'Admin sign-in'})).toBeTruthy();
 expect(screen.getByPlaceholderText('name@company.com')).toBeTruthy();
});
it('keeps local staff login available for a local provider',async()=>{
 authRequest.mockResolvedValue({provider:'local'});render(<LoginPage/>);
 expect(await screen.findByPlaceholderText('name@company.com')).toBeTruthy();
});
it('does not silently choose local Admin login when provider discovery fails',async()=>{
 authRequest.mockRejectedValue(new Error('offline'));render(<LoginPage/>);
 expect(await screen.findByText(/Unable to load sign-in options/)).toBeTruthy();
 expect(screen.queryByPlaceholderText('name@company.com')).toBeNull();
});

it('keeps Admin password and mandatory MFA in the Portal form',async()=>{
 authRequest.mockResolvedValue({provider:'cloudflare'});
 const originalOrigin=window.location.href;
 window.happyDOM.setURL('https://brand.kbzmarcomm.com/');
 adminAuthRequest.mockResolvedValueOnce({turnstileSiteKey:null}).mockResolvedValueOnce({mfaRequired:true});
 render(<LoginPage/>);
 const email=await screen.findByPlaceholderText('name@company.com');
 fireEvent.change(email,{target:{value:'fixture@kbzbank.com'}});
 fireEvent.change(screen.getByPlaceholderText('••••••••'),{target:{value:'fixture-only-password'}});
 fireEvent.submit(email.closest('form'));
 expect(await screen.findByText('Verify your sign-in')).toBeTruthy();
 expect(adminAuthRequest).toHaveBeenCalledWith('login',{email:'fixture@kbzbank.com',pin:'fixture-only-password'});
 expect(screen.queryByPlaceholderText('••••••••')).toBeNull();
 window.happyDOM.setURL(originalOrigin);
});

it('retries the Portal connection without reusing a consumed MFA code',async()=>{
 window.happyDOM.setURL('https://brand.kbzmarcomm.com/');
 authRequest.mockResolvedValue({provider:'cloudflare'});
 adminAuthRequest.mockReset();
 adminAuthRequest.mockResolvedValueOnce({turnstileSiteKey:null}).mockResolvedValueOnce({mfaRequired:true}).mockResolvedValueOnce({ok:true});
 render(<LoginPage/>);
 const email=await screen.findByPlaceholderText('name@company.com');
 fireEvent.change(email,{target:{value:'fixture@kbzbank.com'}});
 fireEvent.change(screen.getByPlaceholderText('••••••••'),{target:{value:'fixture-only-password'}});
 fireEvent.submit(email.closest('form'));
 const code=await screen.findByLabelText('Authenticator code');
 authRequest.mockRejectedValueOnce(Object.assign(new Error('Server starting'),{status:403}));
 fireEvent.change(code,{target:{value:'000000'}});fireEvent.submit(code.closest('form'));
 expect(await screen.findByText('Server starting')).toBeTruthy();
 authRequest.mockResolvedValueOnce({user:{id:'fixture',role:'super_admin'}});
 fireEvent.click(screen.getByRole('button',{name:'Retry Portal connection'}));
 expect(adminAuthRequest.mock.calls.filter(call=>call[0]==='mfa/verify')).toHaveLength(1);
});

it('offers passkey sign-in in the Portal and still requires authenticator MFA',async()=>{
 window.happyDOM.setURL('https://brand.kbzmarcomm.com/');
 authRequest.mockResolvedValue({provider:'cloudflare'});adminAuthRequest.mockReset();
 adminAuthRequest.mockResolvedValueOnce({turnstileSiteKey:null}).mockResolvedValueOnce({options:{challenge:'fixture'}}).mockResolvedValueOnce({mfaRequired:true});
 startAuthentication.mockResolvedValue({id:'fixture-credential',type:'public-key'});
 render(<LoginPage/>);
 fireEvent.change(await screen.findByPlaceholderText('name@company.com'),{target:{value:'Fixture@kbzbank.com'}});
 fireEvent.click(screen.getByRole('button',{name:'Sign in with passkey'}));
 expect(await screen.findByText(/Passkey verified/)).toBeTruthy();
 expect(startAuthentication).toHaveBeenCalledWith({optionsJSON:{challenge:'fixture'}});
 expect(adminAuthRequest).toHaveBeenCalledWith('passkeys/login/verify',{email:'fixture@kbzbank.com',credential:{id:'fixture-credential',type:'public-key'}});
 expect(screen.getByLabelText('Authenticator code')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Back to sign in'}));
 expect(screen.getByRole('button',{name:'Sign in with passkey'})).toBeTruthy();
});
it('does not verify or advance MFA when the passkey prompt is cancelled',async()=>{
 window.happyDOM.setURL('https://brand.kbzmarcomm.com/');
 authRequest.mockResolvedValue({provider:'cloudflare'});adminAuthRequest.mockReset();
 adminAuthRequest.mockResolvedValueOnce({turnstileSiteKey:null}).mockResolvedValueOnce({options:{challenge:'fixture'}});
 startAuthentication.mockRejectedValue(Object.assign(new Error('cancelled'),{name:'NotAllowedError'}));
 render(<LoginPage/>);
 fireEvent.change(await screen.findByPlaceholderText('name@company.com'),{target:{value:'fixture@kbzbank.com'}});
 fireEvent.click(screen.getByRole('button',{name:'Sign in with passkey'}));
 expect(await screen.findByText(/Passkey sign-in was cancelled/)).toBeTruthy();
 expect(adminAuthRequest.mock.calls.some(call=>call[0]==='passkeys/login/verify')).toBe(false);
 expect(screen.queryByLabelText('Authenticator code')).toBeNull();
});
