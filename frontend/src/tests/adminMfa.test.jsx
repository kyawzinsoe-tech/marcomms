// @vitest-environment happy-dom
import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {test,expect,vi,afterEach} from 'vitest';
const login=vi.hoisted(()=>vi.fn());
vi.mock('../context/useAuth',()=>({useAuth:()=>({login})}));
vi.mock('../services/secureFetch',async(importOriginal)=>{const actual=await importOriginal();return {...actual,authRequest:(path,...args)=>path==='provider'?Promise.resolve({provider:'local'}):actual.authRequest(path,...args)};});
vi.mock('qrcode',()=>({default:{toDataURL:async()=> 'data:image/png;base64,AA=='}}));
import {LoginPage} from '../components/LoginPage';
afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();});
async function passwordLogin(){const inputs=await screen.findAllByRole('textbox');fireEvent.change(inputs[0],{target:{value:'admin@example.test'}});fireEvent.change(document.querySelector('input[type=password]'),{target:{value:'Strong password example!'}});fireEvent.click(screen.getByRole('button',{name:/Sign In to Dashboard/}));}
test('MFA challenge follows password and offers separate recovery verification',async()=>{login.mockResolvedValue({mfaRequired:true,enrollmentRequired:false});render(<LoginPage/>);await passwordLogin();await screen.findByText('Verify your sign-in');expect(screen.queryByRole('button',{name:/Sign In to Dashboard/})).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Use recovery code'}));expect(screen.getByText('One-time recovery code')).toBeTruthy();});
test('enrollment shows local setup and recovery codes only once',async()=>{login.mockResolvedValue({mfaRequired:true,enrollmentRequired:true});globalThis.fetch=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({secret:'TESTONLY',uri:'otpauth://totp/test'}))).mockResolvedValueOnce(new Response(JSON.stringify({recoveryCodes:['one-time-test-code'],csrfToken:'rotated'})));render(<LoginPage/>);await passwordLogin();await screen.findByText('TESTONLY');fireEvent.change(screen.getByRole('textbox'),{target:{value:'123456'}});fireEvent.click(screen.getByRole('button',{name:/Verify and continue/}));await waitFor(()=>expect(screen.getByText('one-time-test-code')).toBeTruthy());expect(localStorage.getItem('creativeHubAuthUser')).toBeNull();expect(screen.getByRole('button',{name:/I saved my codes/})).toBeTruthy();});
test('password reset uses a private body and returns to sign-in without granting access',async()=>{
 globalThis.fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({message:'Password reset. Sign in again.'})));
 render(<LoginPage/>);fireEvent.click(await screen.findByRole('button',{name:'Operator recovery code'}));
 fireEvent.change(screen.getByLabelText('One-time reset code'),{target:{value:'test-reset-code'}});
 fireEvent.change(await screen.findByLabelText('New password'),{target:{value:'New private password!'}});
 fireEvent.change(screen.getByLabelText('Confirm new password'),{target:{value:'New private password!'}});
 fireEvent.click(screen.getByRole('button',{name:'Reset password'}));
 await screen.findByText('Password reset. Sign in again.');
 expect(fetch.mock.calls[0][0]).toBe('/api/auth/password-reset');
 expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({resetToken:'test-reset-code',password:'New private password!'});
 expect(localStorage.getItem('creativeHubAuthUser')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Back to sign in'}));
 expect(screen.getByRole('button',{name:/Sign In to Dashboard/})).toBeTruthy();
});

test('email reset request sends email without disclosing account eligibility',async()=>{
 globalThis.fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({message:'If this is an eligible account, a reset link will arrive.'}),{status:202}));
 render(<LoginPage/>);fireEvent.click(await screen.findByRole('button',{name:'Reset password'}));
 fireEvent.change(screen.getByLabelText('Work Email'),{target:{value:'owner@example.test'}});
 fireEvent.click(screen.getByRole('button',{name:'Send reset link'}));
 await screen.findByText('If this is an eligible account, a reset link will arrive.');
 expect(fetch.mock.calls[0][0]).toBe('/api/auth/password-reset/request');
 expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({email:'owner@example.test'});
});
test('email link opens password form directly and cannot establish a login session',async()=>{
 globalThis.fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({message:'Password updated. Sign in again.'})));
 const token='a'.repeat(43);render(<LoginPage initialResetToken={token}/>);
 expect(screen.queryByLabelText('One-time reset code')).toBeNull();
 fireEvent.change(await screen.findByLabelText('New password'),{target:{value:'Private new password!'}});
 fireEvent.change(screen.getByLabelText('Confirm new password'),{target:{value:'Private new password!'}});
 fireEvent.click(screen.getByRole('button',{name:'Reset password'}));await screen.findByText('Password updated. Sign in again.');
 expect(fetch.mock.calls[0][0]).toBe('/api/auth/password-reset/confirm');
 expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({resetToken:token,password:'Private new password!'});
 expect(localStorage.getItem('creativeHubAuthUser')).toBeNull();
});
