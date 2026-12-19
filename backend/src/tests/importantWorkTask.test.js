const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const Work=require('../models/ImportantWork');
const {taskAction,_importantWorkValidation}=require('../controllers/importantWorkController');
const id='507f1f77bcf86cd799439011';
const response=()=>({code:200,status(code){this.code=code;return this},json(body){this.body=body;return this}});
const user={_id:id,name:'Verified participant',role:'viewer',email:'designer@example.com'};
const item={_id:id,createdBy:id,designerEmail:user.email,approvalStatus:'Approved',process:'Approved',comments:[],subtasks:[{_id:id,title:'Resize',completed:false}]};
test('task completion and comments preserve design approvals and bind the verified actor',async()=>{
 const read=mock.method(Work,'findById',async()=>item);
 const write=mock.method(Work,'findOneAndUpdate',async(filter,update)=>{
  assert.equal(filter.__v,3);assert.equal(update.$set.process,undefined);assert.equal(update.$set.approvalStatus,undefined);
  if(update.$push.comments){assert.equal(update.$push.comments.actorName,user.name);assert.equal(update.$push.comments.actor,id);}
  return {...item,taskCompleted:update.$set.taskCompleted,__v:4};
 });
 try{for(const body of [{action:'complete',completed:true},{action:'comment',text:'Review this file',actorName:'Spoofed'},{action:'subtask-complete',subtaskId:id,completed:true}]){const res=response();await taskAction({params:{id},body:{...body,version:3},user},res,error=>{throw error});assert.equal(res.code,200);assert.equal(res.body.item.approvalStatus,'Approved')}}finally{read.mock.restore();write.mock.restore()}
});
test('task participants cannot bypass validation and unrelated readers cannot write',async()=>{
 const read=mock.method(Work,'findById',async()=>item);try{
 for(const [actor,body,status] of [[{...user,_id:'other',email:'other@test.com'},{action:'comment',text:'No'},403],[user,{action:'comment',text:' '},400],[user,{action:'complete',completed:'true'},400],[user,{action:'subtask-complete',subtaskId:'missing',completed:true},404]]){const res=response();await taskAction({params:{id},body:{...body,version:3},user:actor},res,error=>{throw error});assert.equal(res.code,status)}
 }finally{read.mock.restore()}
});
test('project and parent metadata are independently preserved',()=>{
 const result=_importantWorkValidation.payload({title:'Task',designerName:'Designer',supervisorName:'Lead',dueDate:'2027-01-01',parentTask:'Parent campaign',projectName:'Bank project'});assert.equal(result.parentTask,'Parent campaign');assert.equal(result.projectName,'Bank project');
});
