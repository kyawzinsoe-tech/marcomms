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
test('metadata edits preserve approval evidence and reject approval/assignment injection',async()=>{
 const original={...item,title:'Original',dueDate:'2027-01-10',priority:'High',designApprovals:[{name:'Approver'}]};const read=mock.method(Work,'findById',async()=>original);let update;
 const write=mock.method(Work,'findOneAndUpdate',async(filter,patch)=>{update=patch;return {...original,...patch.$set,__v:4}});
 try{const res=response();await taskAction({params:{id},user,body:{version:3,action:'details',title:'Updated',startDate:'2027-01-01',dueDate:'2027-01-12',priority:'Low',effort:'Small'}},res,e=>{throw e});assert.equal(res.code,200);assert.equal(update.$set.title,'Updated');assert.equal(update.$set.approvalStatus,undefined);assert.equal(update.$set.designApprovals,undefined);assert.equal(res.body.item.approvalStatus,'Approved');const bad=response();await taskAction({params:{id},user,body:{version:3,action:'details',approvalStatus:'Approved'}},bad,e=>{throw e});assert.equal(bad.code,400);const dates=response();await taskAction({params:{id},user,body:{version:3,action:'details',startDate:'2027-02-30'}},dates,e=>{throw e});assert.equal(dates.code,400);}finally{read.mock.restore();write.mock.restore()}
});
test('comment edits require author or manager, subtask edits require assignee or manager',async()=>{const work={...item,comments:[{_id:id,text:'Original',actor:'another-person'}]};const read=mock.method(Work,'findById',async()=>work);let calls=0;const write=mock.method(Work,'findOneAndUpdate',async(filter,update)=>{calls++;assert.equal(filter.__v,3);assert.equal(update.$set.process,undefined);return work});try{const denied=response();await taskAction({params:{id},user,body:{version:3,action:'edit-comment',commentId:id,text:'Changed'}},denied,e=>{throw e});assert.equal(denied.code,403);assert.equal(calls,0);const allowed=response();await taskAction({params:{id},user,body:{version:3,action:'edit-subtask',subtaskId:id,title:'New size'}},allowed,e=>{throw e});assert.equal(allowed.code,200);const manager=response();await taskAction({params:{id},user:{...user,role:'super_admin'},body:{version:3,action:'delete-comment',commentId:id}},manager,e=>{throw e});assert.equal(manager.code,200);assert.equal(calls,2);}finally{read.mock.restore();write.mock.restore()}});
test('starting work cannot reopen an approved design or bypass review',async()=>{let current={...item,process:'Planned',approvalStatus:'Pending'};const read=mock.method(Work,'findById',async()=>current);const write=mock.method(Work,'findOneAndUpdate',async(filter,update)=>{assert.equal(update.$set.process,'Designing');assert.equal(update.$set.status,'In Progress');return{...current,...update.$set}});try{const res=response();await taskAction({params:{id},user,body:{action:'start-work',version:3}},res,e=>{throw e});assert.equal(res.code,200);current={...current,approvalStatus:'Approved'};const blocked=response();await taskAction({params:{id},user,body:{action:'start-work',version:3}},blocked,e=>{throw e});assert.equal(blocked.code,409);}finally{read.mock.restore();write.mock.restore()}});
