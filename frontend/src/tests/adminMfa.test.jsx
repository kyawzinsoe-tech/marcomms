// @vitest-environment happy-dom
import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {test,expect,vi,afterEach} from 'vitest';
const login=vi.hoisted(()=>vi.fn());
vi.mock('../context/useAuth',()=>({useAuth:()=>({login})}));
vi.mock('qrcode',()=>({default:{toDataURL:async()=> 'data:image/png;base64,AA=='}}));
import {LoginPage} from '../components/LoginPage';
afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();});
async function passwordLogin(){const inputs=screen.getAllByRole('textbox');fireEvent.change(inputs[0],{target:{value:'admin@example.test'}});fireEvent.change(document.querySelector('input[type=password]'),{target:{value:'Strong password example!'}});fireEvent.click(screen.getByRole('button',{name:/Sign In to Dashboard/}));}
test('MFA challenge follows password and offers separate recovery verification',async()=>{login.mockResolvedValue({mfaRequired:true,enrollmentRequired:false});render(<LoginPage/>);await passwordLogin();await screen.findByText('Verify your sign-in');expect(screen.queryByRole('button',{name:/Sign In to Dashboard/})).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Use recovery code'}));expect(screen.getByText('One-time recovery code')).toBeTruthy();});
test('enrollment shows local setup and recovery codes only once',async()=>{login.mockResolvedValue({mfaRequired:true,enrollmentRequired:true});globalThis.fetch=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({secret:'TESTONLY',uri:'otpauth://totp/test'}))).mockResolvedValueOnce(new Response(JSON.stringify({recoveryCodes:['one-time-test-code'],csrfToken:'rotated'})));render(<LoginPage/>);await passwordLogin();await screen.findByText('TESTONLY');fireEvent.change(screen.getByRole('textbox'),{target:{value:'123456'}});fireEvent.click(screen.getByRole('button',{name:/Verify and continue/}));await waitFor(()=>expect(screen.getByText('one-time-test-code')).toBeTruthy());expect(localStorage.getItem('creativeHubAuthUser')).toBeNull();expect(screen.getByRole('button',{name:/I saved my codes/})).toBeTruthy();});
test('password reset uses a private body and returns to sign-in without granting access',async()=>{
 globalThis.fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({message:'Password reset. Sign in again.'})));
 render(<LoginPage/>);fireEvent.click(screen.getByRole('button',{name:'Reset password'}));
 fireEvent.change(screen.getByLabelText('One-time reset code'),{target:{value:'test-reset-code'}});
 fireEvent.change(screen.getByLabelText('New password'),{target:{value:'New private password!'}});
 fireEvent.change(screen.getByLabelText('Confirm new password'),{target:{value:'New private password!'}});
 fireEvent.click(screen.getByRole('button',{name:'Reset password'}));
 await screen.findByText('Password reset. Sign in again.');
 expect(fetch.mock.calls[0][0]).toBe('/api/auth/password-reset');
 expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({resetToken:'test-reset-code',password:'New private password!'});
 expect(localStorage.getItem('creativeHubAuthUser')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Back to sign in'}));
 expect(screen.getByRole('button',{name:/Sign In to Dashboard/})).toBeTruthy();
});
