import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {LoginPage} from './LoginPage';
vi.mock('../context/useAuth',()=>({useAuth:()=>({login:vi.fn()})}));
vi.mock('../services/secureFetch',()=>({authRequest:vi.fn()}));
import {authRequest} from '../services/secureFetch';
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('uses the server provider even when the build has no provider configured',async()=>{
 authRequest.mockResolvedValue({provider:'cloudflare'});render(<LoginPage/>);
 const link=await screen.findByRole('link',{name:'Open Portal · Admin sign-in'});
 expect(link.getAttribute('href')).toBe('https://brand.kbzmarcomm.com/admin');
 expect(screen.queryByPlaceholderText('name@company.com')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Staff sign-in'}));
 expect(screen.getByRole('link',{name:'Open Portal · Admin sign-in'}).getAttribute('href')).toBe('https://brand.kbzmarcomm.com/admin');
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
