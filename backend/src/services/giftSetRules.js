const crypto=require('crypto');
function createIdentity(userId,requestId,payload){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId||''))fail('Refresh this page before creating a Gift Set.');
 return {id:crypto.createHash('sha256').update(String(userId)+':'+requestId).digest('hex').slice(0,24),fingerprint:crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex')};
}
const fail=(message,statusCode=400)=>{throw Object.assign(new Error(message),{statusCode});};
const text=(value,max)=>String(value??'').trim().slice(0,max);
const integer=(value,min,max,label)=>{if(value===''||value===null||typeof value==='boolean'||!Number.isSafeInteger(Number(value))||Number(value)<min||Number(value)>max)fail(`${label} must be a whole number from ${min} to ${max}.`);return Number(value);};
const canManage=user=>['super_admin','admin','procurement_officer'].includes(user?.role);
function productInput(body,creating=false){
 const name=text(body.name,120);if(!name)fail('Gift Set name is required.');
 if(!Array.isArray(body.contents)||!body.contents.length||body.contents.length>30)fail('Add 1–30 included items.');
 const contents=body.contents.map(item=>{const name=text(item?.name,120);if(!name)fail('Included item name is required.');return{name,quantity:integer(item.quantity,1,10000,'Item quantity')};});
 return {name,category:text(body.category,80),description:text(body.description,1500),designDetails:text(body.designDetails,3000),contents,price:integer(body.price,0,1000000000,'Price'),...(creating?{stock:integer(body.stock??0,0,1000000,'Opening stock')}:{}),...(typeof body.archived==='boolean'?{archived:body.archived}:{})};
}
function orderInput(body){if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.requestId||''))fail('A valid order request ID is required.');return{requestId:body.requestId,quantity:integer(body.quantity,1,10000,'Order quantity'),expectedPrice:integer(body.expectedPrice,0,1000000000,'Expected price'),note:text(body.note,500)};}
function reservationFilter(id,user,input){return{_id:id,archived:false,price:input.expectedPrice,stock:{$gte:input.quantity},'orders.999':{$exists:false},orders:{$not:{$elemMatch:{requestId:input.requestId}}}};}
function transitionAllowed(order,status,manager){if(order.status==='pending')return status==='cancelled'||(manager&&status==='accepted');return manager&&order.status==='accepted'&&['cancelled','fulfilled'].includes(status);}
module.exports={createIdentity,fail,text,integer,canManage,productInput,orderInput,reservationFilter,transitionAllowed};
