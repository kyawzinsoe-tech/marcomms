const express=require('express'),mongoose=require('mongoose');
const GiftSet=require('../models/GiftSet');
const {createIdentity,fail,integer,canManage,productInput,orderInput,reservationFilter,transitionAllowed}=require('../services/giftSetRules');
const {logAuditEvent}=require('../utils/auditLogger');
const router=express.Router();
function validImage(buffer,type){if(!Buffer.isBuffer(buffer))return false;return type==='image/png'?buffer.length>=8&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):type==='image/jpeg'&&buffer.length>=3&&buffer[0]===255&&buffer[1]===216&&buffer[2]===255;}
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const id=req=>{if(!mongoose.isValidObjectId(req.params.id))fail('Invalid Gift Set ID.');return req.params.id;};
const manager=req=>{if(!canManage(req.user))fail('Only an assigned administrator or merchandising officer can manage Gift Sets.',403);};
const audit=(req,action,targetId,metadata={})=>logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action,targetEntity:'gift_set',targetId,ip:req.ip,metadata});
function product(row){return{id:String(row._id),name:row.name,category:row.category,description:row.description,designDetails:row.designDetails,contents:row.contents,price:row.price,stock:row.stock,reserved:row.reserved,sold:row.sold,archived:row.archived,version:row.version,imageUrl:row.hasImage?`/api/gift-sets/${row._id}/image?v=${row.version}`:'',updatedAt:row.updatedAt};}
router.get('/',wrap(async(req,res)=>{res.set('Cache-Control','no-store');const rows=await GiftSet.find(canManage(req.user)?{}:{archived:false}).sort({createdAt:-1}).limit(200);res.json({items:rows.map(product),canManage:canManage(req.user)});}));
router.get('/orders',wrap(async(req,res)=>{res.set('Cache-Control','no-store');const rows=await GiftSet.aggregate([{$unwind:'$orders'},...(!canManage(req.user)?[{$match:{'orders.customerId':new mongoose.Types.ObjectId(String(req.user._id))}}]:[]),{$sort:{'orders.createdAt':-1}},{$limit:200},{$project:{_id:0,productId:{$toString:'$_id'},order:'$orders'}}]);res.json({orders:rows.map(row=>({...row.order,productId:row.productId,customerId:String(row.order.customerId)}))});}));
router.post('/',wrap(async(req,res)=>{
 manager(req);const payload=productInput(req.body,true),key=createIdentity(req.user._id,req.body.requestId,payload);
 const replay=async()=>{const row=await GiftSet.findById(key.id).select('+createFingerprint');if(!row||String(row.createdBy)!==String(req.user._id)||row.createFingerprint!==key.fingerprint)fail('This save request was already used. Refresh the catalogue before saving again.',409);return res.json({item:product(row),replayed:true});};
 if(await GiftSet.exists({_id:key.id}))return replay();
 let row;try{row=await GiftSet.create({...payload,_id:key.id,createFingerprint:key.fingerprint,createdBy:req.user._id});}catch(error){if(error.code===11000)return replay();throw error;}
 audit(req,'GIFT_SET_CREATED',row._id);res.status(201).json({item:product(row)});
}));
router.put('/:id',wrap(async(req,res)=>{manager(req);const fields=productInput(req.body);const version=integer(req.body.version,0,1e12,'Version');const row=await GiftSet.findOneAndUpdate({_id:id(req),version},{$set:fields,$inc:{version:1}},{new:true,runValidators:true});if(!row)fail('This Gift Set changed. Refresh before saving.',409);audit(req,'GIFT_SET_UPDATED',row._id);res.json({item:product(row)});}));
router.post('/:id/stock',wrap(async(req,res)=>{manager(req);const amount=integer(req.body.quantity,1,1000000,'Stock quantity');if(!['in','out'].includes(req.body.direction))fail('Select stock in or stock out.');const delta=req.body.direction==='in'?amount:-amount;const row=await GiftSet.findOneAndUpdate({_id:id(req),stock:delta<0?{$gte:amount}:{$lte:100000000-delta}},{$inc:{stock:delta,version:1}},{new:true});if(!row)fail('Stock changed or the adjustment exceeds available stock. Refresh and retry.',409);audit(req,delta>0?'GIFT_STOCK_RECEIVED':'GIFT_STOCK_ADJUSTED',row._id,{quantity:amount,direction:req.body.direction});res.json({item:product(row)});}));
router.get('/:id/image',wrap(async(req,res)=>{const row=await GiftSet.findOne({_id:id(req),...(!canManage(req.user)?{archived:false}:{})}).select('+imageData');if(!row?.imageData)fail('Image not found.',404);res.set({'Content-Type':'image/webp','Cache-Control':'private, no-store'}).send(row.imageData);}));
router.put('/:id/image',express.raw({type:['image/png','image/jpeg'],limit:'8mb'}),wrap(async(req,res)=>{manager(req);if(!validImage(req.body,req.get('Content-Type')))fail('Choose a PNG or JPEG up to 8 MB.');let data;try{data=await require('sharp')(req.body,{limitInputPixels:40000000}).rotate().resize(1200,1200,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();}catch{fail('Unable to read this image.');}if(data.length>1500000)fail('Choose a smaller image.');const row=await GiftSet.findByIdAndUpdate(id(req),{$set:{imageData:data,hasImage:true},$inc:{version:1}},{new:true});if(!row)fail('Gift Set not found.',404);audit(req,'GIFT_SET_IMAGE_UPDATED',row._id);res.json({item:product(row)});}));
router.post('/:id/orders',wrap(async(req,res)=>{
 const input=orderInput(req.body),productId=id(req),user=req.user;
 const existing=await GiftSet.findOne({_id:productId,orders:{$elemMatch:{requestId:input.requestId,customerId:user._id}}}).select('+orders');
 if(existing){const order=existing.orders.find(o=>o.requestId===input.requestId&&String(o.customerId)===String(user._id));if(order.quantity!==input.quantity||order.unitPrice!==input.expectedPrice||order.note!==input.note)fail('This request ID was already used for another order.',409);return res.json({order,replayed:true});}
 const item=await GiftSet.findById(productId);if(!item||item.archived)fail('This Gift Set is unavailable.',404);
 if(item.price!==input.expectedPrice)fail('The price changed. Refresh before ordering.',409);
 const order={requestId:input.requestId,customerId:user._id,customerName:user.name,customerDepartment:String(user.department||'').trim().slice(0,160),productName:item.name,quantity:input.quantity,unitPrice:item.price,total:input.quantity*item.price,note:input.note,status:'pending',createdAt:new Date(),updatedAt:new Date()};
 const row=await GiftSet.findOneAndUpdate(reservationFilter(productId,user,input),{$inc:{stock:-input.quantity,reserved:input.quantity,version:1},$push:{orders:order}},{new:true});
 if(!row){const duplicate=await GiftSet.findOne({_id:productId,orders:{$elemMatch:{requestId:input.requestId,customerId:user._id}}}).select('+orders');if(duplicate){const saved=duplicate.orders.find(o=>o.requestId===input.requestId&&String(o.customerId)===String(user._id));if(saved.quantity===input.quantity&&saved.unitPrice===input.expectedPrice&&saved.note===input.note)return res.json({order:saved,replayed:true});}fail('Stock or price changed. Refresh and check your Orders before retrying.',409);}
 audit(req,'GIFT_ORDER_PLACED',row._id);res.status(201).json({order,item:product(row)});
}));
router.patch('/:id/orders/:requestId',wrap(async(req,res)=>{
 const item=await GiftSet.findById(id(req)).select('+orders');if(!item)fail('Gift Set not found.',404);
 const order=item.orders.find(o=>o.requestId===req.params.requestId);if(!order)fail('Order not found.',404);
 const manage=canManage(req.user);if(!manage&&String(order.customerId)!==String(req.user._id))fail('Access denied.',403);
 if(!transitionAllowed(order,req.body.status,manage))fail('This order cannot make that status change.',409);
 const delta=req.body.status==='cancelled'?{stock:order.quantity,reserved:-order.quantity}:req.body.status==='fulfilled'?{reserved:-order.quantity,sold:order.quantity}:{};
 const row=await GiftSet.findOneAndUpdate({_id:item._id,orders:{$elemMatch:{requestId:order.requestId,status:order.status,customerId:order.customerId}}},{$set:{'orders.$.status':req.body.status,'orders.$.updatedAt':new Date()},$inc:{...delta,version:1}},{new:true});
 if(!row)fail('Order already changed. Refresh to see its status.',409);audit(req,'GIFT_ORDER_'+req.body.status.toUpperCase(),row._id);res.json({item:product(row)});
}));
module.exports=router;
