const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const Work=require('../models/ImportantWork');
const Board=require('../models/WorkBoard');const oldBoardFind=Board.findById;test.before(()=>{Board.findById=async()=>null});test.after(()=>{Board.findById=oldBoardFind});
const {moveBoard}=require('../controllers/importantWorkController');
const id='507f1f77bcf86cd799439011';
const response=()=>({code:200,status(code){this.code=code;return this},json(body){this.body=body;return this}});
test('board movement persists only the column and keeps approval fields intact',async()=>{
 const doc={_id:id,boardGroup:'KBZPay Market',approvalStatus:'Approved',process:'Approved',createdBy:id,__v:4};
 const stub=mock.method(Work,'findOneAndUpdate',async(filter,update)=>{
  assert.deepEqual(filter,{_id:id,__v:3,deletedAt:{$exists:false}});assert.deepEqual(Object.keys(update.$set).sort(),['boardGroup','updatedBy']);assert.equal(update.$inc.__v,1);assert.equal(update.$push.history.action,'BOARD_MOVED');return doc;
 });
 try{const res=response();await moveBoard({params:{id},body:{boardGroup:'KBZPay Market',version:3},user:{_id:id,role:'super_admin',name:'Manager'}},res,error=>{throw error});assert.equal(res.body.item.approvalStatus,'Approved');assert.equal(res.body.item.__v,4)}finally{stub.mock.restore()}
});
test('board movement rejects readers and invalid columns before writing',async()=>{
 for(const [role,body,expected] of [['viewer',{boardGroup:'WIP',version:0},403],['super_admin',{boardGroup:'Invalid',version:0},400],['super_admin',{boardGroup:'WIP'},400]]){
 const res=response();await moveBoard({params:{id},body,user:{role}},res,error=>{throw error});assert.equal(res.code,expected);
 }
});
test('stale board version reports conflict without overwriting',async()=>{
 const stub=mock.method(Work,'findOneAndUpdate',async()=>null);try{const res=response();await moveBoard({params:{id},body:{boardGroup:'WIP',version:1},user:{role:'super_admin',_id:id}},res,error=>{throw error});assert.equal(res.code,409)}finally{stub.mock.restore()}
});
