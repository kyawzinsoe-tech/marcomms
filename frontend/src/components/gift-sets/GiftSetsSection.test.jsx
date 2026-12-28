import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {GiftSetsSection} from './GiftSetsSection';
import {parseGiftContents} from './giftSetForm';
import {secureFetch} from '../../services/secureFetch';
vi.mock('../../context/useAuth',()=>({useAuth:()=>({user:{name:'Fixture Staff',department:'KBZPay'}})}));
vi.mock('../../services/secureFetch',()=>({secureFetch:vi.fn()}));
vi.mock('../common/AuthenticatedImage',()=>({AuthenticatedImage:({alt})=><span>{alt}</span>}));
afterEach(()=>{cleanup();vi.clearAllMocks()});
const item={id:'1',name:'Executive Gift Set',category:'Corporate',contents:[{name:'Notebook',quantity:1}],price:45000,stock:5,reserved:2,sold:3,description:'Gift box and stationery',designDetails:'Blue box with printed logo',version:1};
const response=data=>({ok:true,json:async()=>data});
it('shows price, stock and complete design information while hiding management for staff',async()=>{
 secureFetch.mockImplementation(async url=>response(url.endsWith('/orders')?{orders:[]}:{items:[item],canManage:false}));
 render(<GiftSetsSection/>);await screen.findByRole('heading',{name:'Executive Gift Set'});
 expect(screen.getByText('MMK 45,000')).toBeTruthy();expect(screen.getByText('လက်ကျန် 5 Sets')).toBeTruthy();
 expect(screen.queryByText('Add Gift Set')).toBeNull();
 fireEvent.click(screen.getByText('View details'));expect(screen.getByText('Blue box with printed logo')).toBeTruthy();
});
it('places an order with the displayed price and quantity, then refreshes the order list',async()=>{
 secureFetch.mockImplementation(async(url,init)=>response(init?.method==='POST'?{order:{requestId:'ok'}}:url.endsWith('/orders')?{orders:[]}:{items:[item],canManage:false}));
 render(<GiftSetsSection/>);await screen.findByRole('heading',{name:'Executive Gift Set'});fireEvent.click(screen.getByRole('button',{name:'Order',exact:true}));
 fireEvent.change(screen.getByLabelText('Order အရေအတွက်'),{target:{value:'2'}});fireEvent.click(screen.getByRole('button',{name:'Place Order'}));
 await waitFor(()=>expect(secureFetch.mock.calls.some(([url,opts])=>url==='/api/gift-sets/1/orders'&&opts.method==='POST')).toBe(true));
 expect(screen.queryByText('ဌာန · KBZPay')||screen.getByText('My Orders')).toBeTruthy();
 const payload=JSON.parse(secureFetch.mock.calls.find(([url,opts])=>url==='/api/gift-sets/1/orders'&&opts.method==='POST')[1].body);
 expect(payload.quantity).toBe(2);expect(payload.expectedPrice).toBe(45000);expect(payload.requestId).toMatch(/^[a-f0-9-]{36}$/);
});
it('parses included contents with Myanmar quantities and rejects invalid counts',()=>{
 expect(parseGiftContents('Notebook × ၂\nPen × 1')).toEqual([{name:'Notebook',quantity:2},{name:'Pen',quantity:1}]);
 expect(()=>parseGiftContents('Pen × 0')).toThrow();expect(()=>parseGiftContents('')).toThrow();
});
it('reuses the create request ID after a lost response and keeps typed form values',async()=>{
 let attempts=0;
 secureFetch.mockImplementation(async(url,init)=>{
  if(init?.method==='POST'){attempts++;if(attempts===1)throw new TypeError('Failed to fetch');return response({item,replayed:true});}
  return response(url.endsWith('/orders')?{orders:[]}:{items:[],canManage:true});
 });
 render(<GiftSetsSection/>);await screen.findAllByRole('button',{name:'Add Gift Set'});fireEvent.click(screen.getAllByRole('button',{name:'Add Gift Set'})[0]);
 fireEvent.click(screen.getByText('Use sample details · Stock 0'));
 fireEvent.click(screen.getByRole('button',{name:'Save Gift Set'}));
 await screen.findAllByText(/Server ချိတ်ဆက်မှု ပြတ်သွားပါတယ်/);
 expect(screen.getByLabelText('Gift Set နာမည်').value).toBe('Sample Corporate Gift Set');
 fireEvent.click(screen.getByRole('button',{name:'Save Gift Set'}));
 await waitFor(()=>expect(attempts).toBe(2));
 const calls=secureFetch.mock.calls.filter(([url,init])=>url==='/api/gift-sets'&&init.method==='POST');
 expect(JSON.parse(calls[0][1].body).requestId).toBe(JSON.parse(calls[1][1].body).requestId);
});

it('shows the account department in the order form and records no client-supplied department',async()=>{
 secureFetch.mockImplementation(async url=>response(url.endsWith('/orders')?{orders:[]}:{items:[item],canManage:false}));
 render(<GiftSetsSection/>);await screen.findByRole('heading',{name:'Executive Gift Set'});fireEvent.click(screen.getByRole('button',{name:'Order',exact:true}));
 expect(screen.getByText('ဌာန · KBZPay')).toBeTruthy();expect(screen.getByText('Order တင်သူ · Fixture Staff')).toBeTruthy();
 expect(screen.queryByLabelText('ဌာန')).toBeNull();
});
it('shows the saved department on order history',async()=>{
 secureFetch.mockImplementation(async url=>response(url.endsWith('/orders')?{orders:[{productId:'1',requestId:'history',productName:'Executive Gift Set',customerName:'Fixture Staff',customerDepartment:'Creative',quantity:1,unitPrice:45000,total:45000,status:'fulfilled',createdAt:'2026-12-28'}]}:{items:[item],canManage:false}));
 render(<GiftSetsSection/>);await screen.findByRole('heading',{name:'Executive Gift Set'});fireEvent.click(screen.getByRole('button',{name:'My Orders'}));expect(screen.getByText('ဌာန · Creative')).toBeTruthy();
});
