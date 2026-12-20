const Board=require('../models/WorkBoard');
const Work=require('../models/ImportantWork');
const {logAuditEvent}=require('../utils/auditLogger');
const defaults=()=>Board.defaults.map(key=>({key,name:key}));
exports.list=async(req,res,next)=>{try{const board=await Board.findById('important-work');res.json({columns:board?.columns||defaults(),version:board?.__v||0});}catch(e){next(e)}};
exports.change=async(req,res,next)=>{try{
 if(!require('./importantWorkController')._canAssignDesign(req.user))return res.status(403).json({error:'Only work managers can change board columns.'});
 let board=await Board.findById('important-work');if(!board)board=await Board.create({_id:'important-work'});
 if(!Number.isInteger(req.body.version)||req.body.version!==board.__v)return res.status(409).json({error:'Board changed. Refresh and try again.'});
 const {key,action}=req.body,index=board.columns.findIndex(column=>column.key===key);
 if(index<0)return res.status(400).json({error:'Column not found.'});
 if(action==='rename'){const name=String(req.body.name||'').trim();if(!name||name.length>80)return res.status(400).json({error:'Enter a column name of up to 80 characters.'});board.columns[index].name=name;}
 else if(action==='move'){const to=req.body.to;if(!Number.isInteger(to)||to<0||to>=board.columns.length)return res.status(400).json({error:'Invalid column position.'});const columns=board.columns.map(c=>({key:c.key,name:c.name}));const [column]=columns.splice(index,1);columns.splice(to,0,column);board.columns=columns;}
 else if(action==='delete'){if(board.columns.length<=1)return res.status(400).json({error:'Keep at least one column.'});if(await Work.exists(key==='WIP'?{$or:[{boardGroup:key},{boardGroup:{$exists:false}}]}:{boardGroup:key}))return res.status(409).json({error:'Move the tasks to another column before deleting this column.'});board.columns.splice(index,1);}
 else return res.status(400).json({error:'Invalid board action.'});
 await board.save();logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'WORK_BOARD_UPDATED',targetEntity:'WorkBoard',targetId:board._id,metadata:{action,key}});res.json({columns:board.columns,version:board.__v});
 }catch(e){if(e.name==='VersionError'||e.code===11000)return res.status(409).json({error:'Board changed. Refresh and try again.'});next(e)}};
