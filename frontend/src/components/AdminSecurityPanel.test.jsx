import React from 'react';
import {render,screen,waitFor,cleanup} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
import {AdminSecurityPanel} from './AdminSecurityPanel';
import {authRequest} from '../services/secureFetch';
vi.mock('../services/secureFetch',()=>({authRequest:vi.fn()}));
vi.mock('./CloudflareAdminSecurity',()=>({CloudflareAdminSecurity:()=> <p>Current Admin security controls</p>}));
afterEach(()=>{cleanup();vi.resetAllMocks();});
it('routes Cloudflare accounts straight to Worker controls without calling legacy security',async()=>{
 authRequest.mockResolvedValue({provider:'cloudflare'});render(<AdminSecurityPanel/>);
 await screen.findByText('Current Admin security controls');
 expect(authRequest.mock.calls.map(([path])=>path)).toEqual(['provider']);
 expect(screen.queryByText(/Not enrolled/)).toBeNull();expect(screen.queryByRole('button',{name:'Replace recovery codes'})).toBeNull();
});
it('never offers legacy factor changes or claims unenrolled MFA after a failed provider lookup',async()=>{
 authRequest.mockRejectedValue(new Error('Service unavailable.'));render(<AdminSecurityPanel/>);
 await screen.findByText('Security status could not be verified. Reload this page to retry.');
 expect(screen.queryByText(/Not enrolled/)).toBeNull();expect(screen.queryByRole('button',{name:'Replace recovery codes'})).toBeNull();
});
it('shows local security only after the local provider and its security state are verified',async()=>{
 authRequest.mockImplementation(async path=>path==='provider'?{provider:'local'}:{enabled:true,passkeys:[],sessions:[]});render(<AdminSecurityPanel/>);
 await waitFor(()=>expect(screen.getByText(/Authenticator MFA: Enabled/)).toBeTruthy());
 expect(authRequest).toHaveBeenCalledWith('security',null,'GET');
});
