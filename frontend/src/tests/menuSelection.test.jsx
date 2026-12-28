import React from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {afterEach,test,expect,vi} from 'vitest';
import {UserModal} from '../components/UserModal';
vi.mock('../services/secureFetch',()=>({authRequest:vi.fn().mockResolvedValue({provider:'cloudflare'})}));
afterEach(cleanup);
const editingUser={id:'one',name:'Preview Admin',email:'admin@example.com',role:'admin',department:'Creative',assignedMenus:['reports'],menuAccess:[]};
test('only Super Admin can see and save per-menu selections',async()=>{
  const onSave=vi.fn().mockResolvedValue({});
  render(<UserModal isOpen editingUser={editingUser} currentUserRole="super_admin" onSave={onSave}/>);
  fireEvent.click(screen.getByText('Advanced permissions'));
  const checkbox=screen.getByLabelText('Properties List',{selector:'input'});
  fireEvent.click(checkbox);
  await screen.findByText('Email invitation');
  fireEvent.submit(checkbox.closest('form'));
  await waitFor(()=>expect(onSave).toHaveBeenCalled());
  expect(onSave.mock.calls[0][0].assignedMenus).toEqual(['reports','properties']);
  expect(screen.queryByRole('option',{name:'Research'})).toBeNull();
});
test('Administrator cannot see the menu assignment controls',()=>{
  render(<UserModal isOpen editingUser={{...editingUser,role:'viewer'}} currentUserRole="admin" onSave={vi.fn()}/>);
  expect(screen.queryByText('Assigned Portal Menus')).toBeNull();
  expect(screen.queryByText('Additional Menu Access — View Only')).toBeNull();
});

test('new staff accounts use an email invitation without a creator-chosen password',async()=>{
 const onSave=vi.fn().mockResolvedValue({});
 render(<UserModal isOpen currentUserRole="super_admin" onSave={onSave}/>);
 await screen.findByText('Email invitation');
 expect(screen.queryByLabelText(/Account Password/)).toBeNull();
 fireEvent.change(screen.getByLabelText(/Full Name/),{target:{value:'Invitation Fixture'}});
 const email=screen.getByLabelText(/Work Email/);
 fireEvent.change(email,{target:{value:'fixture@kbzbank.com'}});
 fireEvent.submit(email.closest('form'));
 await waitFor(()=>expect(onSave).toHaveBeenCalled());
 expect(onSave.mock.calls[0][0]).not.toHaveProperty('password');
});

test('missing Admin MFA is summarized beside Create Account and focuses its field',async()=>{
 const onSave=vi.fn();const {container}=render(<UserModal isOpen currentUserRole="super_admin" onSave={onSave}/>);
 await screen.findByText('Email invitation');
 fireEvent.change(screen.getByLabelText(/Full Name/),{target:{value:'Fixture'}});
 fireEvent.change(screen.getByLabelText(/Work Email/),{target:{value:'fixture@kbzbank.com'}});
 fireEvent.change(screen.getByLabelText('Role *'),{target:{value:'admin'}});
 const code=screen.getByLabelText('Invitation authenticator code');
 fireEvent.click(screen.getByRole('button',{name:'Create Account'}));
 const summary=screen.getAllByRole('alert').find(element=>element.closest('.modal-footer'));expect(summary.textContent).toContain('Enter your current authenticator code');
 expect(summary.closest('.modal-footer')).toBeTruthy();expect(document.activeElement).toBe(code);expect(onSave).not.toHaveBeenCalled();
});
test('shows server errors inside the account dialog and keeps it open for correction',async()=>{
 const onSave=vi.fn().mockRejectedValue(new Error('This account already exists. Open Edit Account.'));
 render(<UserModal isOpen currentUserRole="super_admin" onSave={onSave}/>);
 await screen.findByText('Email invitation');
 fireEvent.change(screen.getByLabelText(/Full Name/),{target:{value:'Fixture'}});
 fireEvent.change(screen.getByLabelText(/Work Email/),{target:{value:'fixture@kbzbank.com'}});
 fireEvent.click(screen.getByRole('button',{name:'Create Account'}));
 const summary=await screen.findByRole('alert');expect(summary.textContent).toContain('This account already exists');expect(summary.closest('[role="dialog"]')).toBeTruthy();
 await waitFor(()=>expect(screen.getByRole('button',{name:'Create Account'}).disabled).toBe(false));
});
test('announces account and email progress and prevents repeated submission while saving',async()=>{
 let fail;const onSave=vi.fn(()=>new Promise((resolve,reject)=>{fail=reject;}));
 render(<UserModal isOpen currentUserRole="super_admin" onSave={onSave}/>);
 await screen.findByText('Email invitation');
 fireEvent.change(screen.getByLabelText(/Full Name/),{target:{value:'Fixture'}});
 const email=screen.getByLabelText(/Work Email/);fireEvent.change(email,{target:{value:'fixture@kbzbank.com'}});
 fireEvent.submit(email.closest('form'));
 expect(screen.getByRole('status').textContent).toContain('creating the account and sending');
 expect(screen.getByRole('button',{name:'Creating and sending…'}).disabled).toBe(true);
 fireEvent.submit(email.closest('form'));expect(onSave).toHaveBeenCalledTimes(1);
 fail(new Error('Temporary service failure'));
 expect(await screen.findByRole('alert')).toBeTruthy();expect(screen.queryByRole('status')).toBeNull();
});

test('starts with a compact role selector and collapsed access controls, preserving saved menus',()=>{
 const {container}=render(<UserModal isOpen editingUser={editingUser} currentUserRole="super_admin" onSave={vi.fn()}/>);
 expect(screen.getByLabelText('Role *').value).toBe('admin');
 expect(screen.queryAllByRole('radio')).toHaveLength(0);
 expect(container.querySelector('details').open).toBe(false);
 expect(screen.getByText('1 menus selected')).toBeTruthy();
 fireEvent.click(screen.getByText('Advanced permissions'));
 expect(container.querySelector('details').open).toBe(true);
 expect(screen.getByLabelText('Reports & Data',{selector:'input'}).checked).toBe(true);
});
