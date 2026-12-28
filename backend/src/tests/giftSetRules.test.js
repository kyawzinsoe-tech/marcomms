const test=require('node:test'),assert=require('node:assert/strict');
const {canManage,productInput,orderInput,reservationFilter,transitionAllowed}=require('../services/giftSetRules');
const {API_MENUS}=require('../middleware/authMiddleware');
const {validateAssignedMenus}=require('../utils/menuAccess');
const sample={name:'Executive Gift Set',price:45000,stock:20,contents:[{name:'Notebook',quantity:1},{name:'Pen',quantity:2}],designDetails:'Blue box, printed logo'};
const requestId='a67b3864-1327-4d28-b894-34f00e4a7416';
test('validates product quantities, integer prices and server-controlled inventory fields',()=>{
 assert.equal(productInput(sample,true).stock,20);
 assert.equal(productInput({...sample,stock:999,sold:500,reserved:700}).stock,undefined);
 assert.equal(productInput(sample).sold,undefined);
 for(const patch of [{price:-1},{price:1.5},{contents:[]},{contents:[{name:'Pen',quantity:0}]},{stock:-1}])assert.throws(()=>productInput({...sample,...patch},true));
});
test('orders reject invalid quantities, missing request IDs and non-integer prices',()=>{
 assert.equal(orderInput({requestId,quantity:2,expectedPrice:45000}).quantity,2);
 for(const patch of [{requestId:'wrong'},{quantity:0},{quantity:1.1},{expectedPrice:-1}])assert.throws(()=>orderInput({requestId,quantity:1,expectedPrice:45000,...patch}));
});
test('stock reservation atomically guards stock, price, archive state, request identity and order capacity',()=>{
 const filter=reservationFilter('product',{_id:'user'},{requestId,quantity:3,expectedPrice:45000});
 assert.equal(filter.archived,false);assert.equal(filter.price,45000);assert.deepEqual(filter.stock,{$gte:3});
 assert.deepEqual(filter.orders,{$not:{$elemMatch:{requestId}}});assert.deepEqual(filter['orders.999'],{$exists:false});
});
test('staff cannot approve or fulfil orders; completed or cancelled orders cannot release stock again',()=>{
 assert.equal(transitionAllowed({status:'pending'},'cancelled',false),true);
 assert.equal(transitionAllowed({status:'pending'},'accepted',false),false);
 assert.equal(transitionAllowed({status:'pending'},'fulfilled',true),false);
 assert.equal(transitionAllowed({status:'accepted'},'fulfilled',true),true);
 assert.equal(transitionAllowed({status:'accepted'},'cancelled',false),false);
 for(const status of ['cancelled','fulfilled'])assert.equal(transitionAllowed({status},'cancelled',true),false);
});
test('management roles and explicit menu authorization are enforced independently',()=>{
 assert.equal(canManage({role:'viewer'}),false);assert.equal(canManage({role:'admin'}),true);
 assert.equal(canManage({role:'procurement_officer'}),true);
 assert.equal(API_MENUS['gift-sets'],'gift-sets');assert.deepEqual(validateAssignedMenus(['gift-sets']),['gift-sets']);
});
test('create retries map to a fixed per-user product ID and detect changed payloads',()=>{
 const {createIdentity}=require('../services/giftSetRules');const a=createIdentity('one',requestId,sample),b=createIdentity('one',requestId,sample);
 assert.deepEqual(a,b);assert.match(a.id,/^[a-f0-9]{24}$/);
 assert.notEqual(createIdentity('two',requestId,sample).id,a.id);
 assert.notEqual(createIdentity('one',requestId,{...sample,price:50000}).fingerprint,a.fingerprint);
 assert.throws(()=>createIdentity('one','wrong',sample));
});
