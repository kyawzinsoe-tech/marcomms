import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
import {EmailLinkLogin} from './EmailLinkLogin';
import {authRequest,adminAuthRequest} from '../services/secureFetch';
import {acceptSession} from '../services/authService';
vi.mock('../services/secureFetch',()=>({authRequest:vi.fn(),adminAuthRequest:vi.fn()}));
vi.mock('../services/authService',()=>({acceptSession:vi.fn(),connectPortalSession:vi.fn()}));
afterEach(()=>{cleanup();vi.clearAllMocks()});
it('requests an Admin email link without any password field',async()=>{
 adminAuthRequest.mockImplementation(async path=>path==='config'?{}:{message:'Check your inbox.'});
 render(<EmailLinkLogin/>);expect(screen.queryByLabelText('Password')).toBeNull();
 fireEvent.change(screen.getByLabelText('Work Email'),{target:{value:'fixture@kbzbank.com'}});fireEvent.click(screen.getByRole('button',{name:'Email sign-in link'}));
 await screen.findByText('Check your inbox.');expect(adminAuthRequest).toHaveBeenCalledWith('email-link/request',{email:'fixture@kbzbank.com'});
});
it('does not consume an email token until the user explicitly continues; MFA is still required',async()=>{
 authRequest.mockImplementation(async path=>path==='email-link/consume'?{mfaRequired:true,enrollmentRequired:false}: {user:{name:'Fixture'}});
 render(<EmailLinkLogin initialToken={'A'.repeat(43)}/>);expect(authRequest).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Continue to authenticator'}));await screen.findByLabelText('Authenticator code');expect(acceptSession).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('Authenticator code'),{target:{value:'123456'}});fireEvent.click(screen.getByRole('button',{name:'Verify authenticator'}));
 await waitFor(()=>expect(acceptSession).toHaveBeenCalledWith({user:{name:'Fixture'}}));expect(authRequest).toHaveBeenCalledWith('mfa/verify',{code:'123456'});
});
