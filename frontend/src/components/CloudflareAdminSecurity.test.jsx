import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup,within} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
import {CloudflareAdminSecurity} from './CloudflareAdminSecurity';
import {adminSecurityRequest as api} from '../services/adminSecurityService';
vi.mock('../services/adminSecurityService',()=>({adminSecurityRequest:vi.fn()}));
afterEach(()=>{cleanup();vi.resetAllMocks();});
function setup(role='super_admin'){
 api.mockImplementation(async(path,method='GET')=>method!=='GET'?{message:'Updated.'}:path==='session'?{role}:path==='passkeys'?{passkeys:[]}:path==='admins'?{rows:[]}:{active:[{id:'opaque-session-reference',email:'test@example.test',browser:'Test browser',signedInAt:1,lastSeenAt:2}],history:[]});
 render(<CloudflareAdminSecurity/>);
}
it('keeps Super Admin directory actions out of regular Admin screens',async()=>{setup('admin');await screen.findByText('No passkeys registered.');expect(screen.queryByRole('button',{name:'Submit Admin action'})).toBeNull();expect(api.mock.calls.some(([path])=>path==='admins')).toBe(false);});
it('submits scoped Admin invitations with fresh MFA to the existing endpoint',async()=>{
 setup();const button=await screen.findByRole('button',{name:'Submit Admin action'});const form=button.closest('form');
 fireEvent.change(within(form).getByLabelText('Corporate email'),{target:{value:'invited@example.test'}});
 fireEvent.change(within(form).getByLabelText('Fresh authenticator code'),{target:{value:'test-only'}});
 fireEvent.submit(form);await waitFor(()=>expect(api).toHaveBeenCalledWith('admins','POST',expect.objectContaining({email:'invited@example.test',code:'test-only',scope:'portal',action:'create'})));
});
it('revokes the selected Admin session with step-up proof and clears the code',async()=>{
 setup();const button=await screen.findByRole('button',{name:'Revoke this Admin session'});const form=button.closest('form');const input=within(form).getByLabelText('Fresh authenticator code');fireEvent.change(input,{target:{value:'test-only'}});fireEvent.submit(form);
 await waitFor(()=>expect(api).toHaveBeenCalledWith('sessions','DELETE',{id:'opaque-session-reference',code:'test-only'}));await waitFor(()=>expect(input.value).toBe(''));
});
it('replaces recovery codes with Worker MFA proof and shows them only until dismissed',async()=>{
 setup();const original=api.getMockImplementation();api.mockImplementation(async(path,...args)=>path==='mfa/recovery'?{recoveryCodes:['TEST-ONLY-RECOVERY'],message:'Save codes.'}:original(path,...args));
 const button=await screen.findByRole('button',{name:'Replace recovery codes'});const form=button.closest('form');fireEvent.change(within(form).getByLabelText('Fresh authenticator code'),{target:{value:'test-only'}});fireEvent.submit(form);
 await screen.findByText('TEST-ONLY-RECOVERY');expect(api).toHaveBeenCalledWith('mfa/recovery','POST',{code:'test-only'});
 fireEvent.click(screen.getByRole('button',{name:'I saved these recovery codes'}));expect(screen.queryByText('TEST-ONLY-RECOVERY')).toBeNull();expect(localStorage.getItem('recoveryCodes')).toBeNull();
});

it('keeps a single account roster and does not fetch a duplicate Admin directory',async()=>{setup();await screen.findByRole('button',{name:'Submit Admin action'});expect(api.mock.calls.some(([path])=>path==='admins')).toBe(false);expect(screen.getByText(/The account roster above manages Portal roles/)).toBeTruthy();});
