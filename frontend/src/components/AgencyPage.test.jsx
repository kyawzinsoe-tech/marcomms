import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
vi.mock('../context/useAuth',()=>({useAuth:()=>({user:null,loading:false})}));
import {AgencyPage} from './AgencyPage';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('Bank and Pay links have separate branded sign-in pages without Portal controls',async()=>{
 history.replaceState(null,'','/agency/pay');globalThis.fetch=vi.fn().mockResolvedValue(new Response('{"error":"Sign in"}',{status:401}));
 render(<AgencyPage/>);expect(screen.getByRole('heading',{name:'KBZPay · Agency Brand Identity'})).toBeTruthy();
 expect(screen.queryByText('Subscriptions')).toBeNull();expect(screen.queryByRole('combobox')).toBeNull();
 fireEvent.change(screen.getByLabelText('Email'),{target:{value:'contact@example.com'}});fireEvent.change(screen.getByLabelText('Password'),{target:{value:'fixture-password-123'}});fireEvent.submit(screen.getByLabelText('Email').closest('form'));
 await waitFor(()=>expect(fetch.mock.calls.some(([url,opts])=>url==='/api/agency/login'&&JSON.parse(opts.body).brand==='pay')).toBe(true));
});
it('hides account-provisioning controls from unauthenticated visitors',()=>{
 history.replaceState(null,'','/agency/manage');globalThis.fetch=vi.fn().mockResolvedValue(new Response('{"error":"Sign in"}',{status:401}));render(<AgencyPage/>);
 expect(screen.getByRole('link',{name:'Super Admin sign-in'})).toBeTruthy();expect(screen.queryByLabelText('Agency name')).toBeNull();expect(screen.queryByRole('button',{name:'Create agency setup link'})).toBeNull();
});
