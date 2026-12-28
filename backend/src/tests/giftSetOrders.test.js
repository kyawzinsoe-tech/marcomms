const test=require('node:test'),assert=require('node:assert/strict');
const express=require('express');
const Model=require('../models/GiftSet');
const audit=require('../utils/auditLogger');
audit.logAuditEvent=()=>{};
const routes=require('../routes/giftSetRoutes');
const productId='507f1f77bcf86cd799439011',customer='507f1f77bcf86cd799439012';
const first='a67b3864-1327-4d28-b894-34f00e4a7416',second='a67b3864-1327-4d28-b894-34f00e4a7417';
test('HTTP order flow reserves once, rejects overselling and restores cancelled stock exactly once',async()=>{
 const original={findOne:Model.findOne,findById:Model.findById,findOneAndUpdate:Model.findOneAndUpdate};
 const row={_id:productId,name:'Fixture Gift',price:45000,stock:5,reserved:0,sold:0,archived:false,orders:[],version:0,contents:[]};
 Model.findOne=filter=>({select:async()=>{const wanted=filter.orders.$elemMatch;return row.orders.some(o=>o.requestId===wanted.requestId&&String(o.customerId)===String(wanted.customerId))?row:null;}});
 Model.findById=()=>({then:resolve=>Promise.resolve(row).then(resolve),select:async()=>row});
 Model.findOneAndUpdate=async(filter,update)=>{
  if(filter.stock&&row.stock<filter.stock.$gte)return null;
  if(filter.orders?.$not&&row.orders.some(o=>o.requestId===filter.orders.$not.$elemMatch.requestId))return null;
  let order;
  if(filter.orders?.$elemMatch){const match=filter.orders.$elemMatch;order=row.orders.find(o=>o.requestId===match.requestId&&o.status===match.status&&String(o.customerId)===String(match.customerId));if(!order)return null;}
  for(const [key,value]of Object.entries(update.$inc||{}))row[key]+=value;
  if(update.$push?.orders)row.orders.push(update.$push.orders);
  if(order&&update.$set){order.status=update.$set['orders.$.status'];order.updatedAt=update.$set['orders.$.updatedAt'];}
  return row;
 };
 const app=express();app.use(express.json());app.use((req,res,next)=>{req.user={_id:req.get('x-test-user')||customer,name:'Fixture Staff',department:'KBZPay',role:req.get('x-test-role')||'viewer'};next();});app.use('/api/gift-sets',routes);app.use((err,req,res,next)=>res.status(err.statusCode||500).json({error:err.message}));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const base=`http://127.0.0.1:${server.address().port}/api/gift-sets/${productId}`;
 const place=requestId=>fetch(base+'/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId,quantity:3,expectedPrice:45000,customerDepartment:'Spoofed Department'})});
 try{
  const results=await Promise.all([place(first),place(second)]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);assert.equal(row.stock,2);assert.equal(row.reserved,3);assert.equal(row.orders.length,1);assert.equal(row.orders[0].total,135000);assert.equal(row.orders[0].customerDepartment,'KBZPay');
  const saved=row.orders[0].requestId;assert.equal((await place(saved)).status,200);assert.equal(row.stock,2);
  const cancel=()=>fetch(base+'/orders/'+saved,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:'cancelled'})});
  assert.equal((await cancel()).status,200);assert.equal(row.stock,5);assert.equal(row.reserved,0);assert.equal((await cancel()).status,409);assert.equal(row.stock,5);
  const third='a67b3864-1327-4d28-b894-34f00e4a7418';assert.equal((await place(third)).status,201);
  const status=(value,role='admin',user=customer)=>fetch(base+'/orders/'+third,{method:'PATCH',headers:{'Content-Type':'application/json','x-test-role':role,'x-test-user':user},body:JSON.stringify({status:value})});
  assert.equal((await status('cancelled','viewer','507f1f77bcf86cd799439099')).status,403);
  assert.equal((await status('accepted')).status,200);assert.equal(row.reserved,3);
  assert.equal((await status('fulfilled','viewer')).status,409);
  assert.equal((await status('fulfilled')).status,200);assert.equal(row.stock,2);assert.equal(row.reserved,0);assert.equal(row.sold,3);
  assert.equal((await status('fulfilled')).status,409);assert.equal(row.sold,3);

 }finally{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));Object.assign(Model,original);}
});
test('repeating a product save after a lost response returns the original product without adding stock twice',async()=>{
 const original={exists:Model.exists,create:Model.create,findById:Model.findById};let row,created=0;
 Model.exists=async()=>row?{_id:row._id}:null;
 Model.create=async data=>{created++;row={...data,contents:data.contents,version:0,reserved:0,sold:0};return row;};
 Model.findById=()=>({select:async()=>row});
 const app=express();app.use(express.json());app.use((req,res,next)=>{req.user={_id:customer,name:'Fixture Admin',role:'admin'};next();});app.use('/api/gift-sets',routes);app.use((err,req,res,next)=>res.status(err.statusCode||500).json({error:err.message}));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 const save=(price=50000)=>fetch(`http://127.0.0.1:${server.address().port}/api/gift-sets`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Fixture Gift',contents:[{name:'Pen',quantity:1}],price,stock:2000,requestId:first})});
 try{assert.equal((await save()).status,201);const replay=await save();assert.equal(replay.status,200);assert.equal((await replay.json()).replayed,true);assert.equal(created,1);assert.equal(row.stock,2000);assert.equal((await save(60000)).status,409);assert.equal(created,1);}
 finally{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));Object.assign(Model,original);}
});
