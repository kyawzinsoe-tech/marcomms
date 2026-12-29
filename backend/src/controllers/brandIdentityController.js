const mongoose=require('mongoose');
const Resource=require('../models/BrandResource');
const {createBrandPreview,imageExtensions}=require('../services/brandPreview');
const pendingPreviews=new Map();
const {logAuditEvent}=require('../utils/auditLogger');
const categories=['Logo','Typography','Colour','Imagery','Layout','Templates','Guidelines'];
const brands=['kbz_bank','kbz_pay','kbz_comms'];
const MAX_BYTES=10*1024*1024;
const allowed=new Set(['png','jpg','jpeg','svg','pdf','zip','woff','woff2','ttf','otf']);
function validFile(bytes,extension){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX_BYTES||!allowed.has(extension))return false;
 const start=bytes.subarray(0,16);
 if(extension==='png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(['jpg','jpeg'].includes(extension))return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(extension==='pdf')return start.toString('ascii').startsWith('%PDF-');
 if(extension==='zip')return [[3,4],[5,6],[7,8]].some(pair=>bytes[0]===80&&bytes[1]===75&&bytes[2]===pair[0]&&bytes[3]===pair[1]);
 if(extension==='woff'||extension==='woff2')return start.toString('ascii').startsWith(extension==='woff'?'wOFF':'wOF2');
 if(extension==='otf')return start.toString('ascii').startsWith('OTTO');
 if(extension==='ttf')return bytes.subarray(0,4).equals(Buffer.from([0,1,0,0]));
 // SVG is downloadable only, never served inline or interpreted by the portal.
 return /^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(bytes.subarray(0,4096).toString('utf8').trimStart());
}
const serialize=r=>({id:String(r._id),title:r.title,description:r.description,category:r.category,brand:r.brand,fileType:r.extension.toUpperCase(),fileSize:r.fileSize,published:r.published,previewUrl:r.published&&(r.hasPreview||imageExtensions.has(r.extension))?`/api/brand-identity/resources/${r._id}/preview?v=${encodeURIComponent(String(r.updatedAt||''))}`:null,updatedAt:r.updatedAt});
exports.list=async(req,res,next)=>{try{const resources=await Resource.find({...(req.brandScope?{brand:req.brandScope}:{}),archived:false,...(req.brandManagement?{}:{published:true})}).select('-fileData -previewData -fileName -createdBy').sort({updatedAt:-1});res.set('Cache-Control','private, no-store');res.json({resources:resources.map(serialize)});}catch(error){next(error);}};
exports.upload=async(req,res,next)=>{try{
 let body;try{const encoded=req.get('x-brand-metadata')||'';if(encoded.length>12000)throw Error();body=JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return res.status(400).json({error:'Invalid resource details.'});}
 const title=typeof body.title==='string'?body.title.trim():'';
 const description=typeof body.description==='string'?body.description.trim():'';
 const name=typeof body.fileName==='string'?body.fileName:'';
 const extension=name.split('.').pop().toLowerCase();
 if(!title||title.length>160||description.length>1600||!categories.includes(body.category)||!brands.includes(body.brand)||!validFile(req.body,extension))return res.status(400).json({error:'Add a title, category and valid PNG, JPG, SVG, PDF, ZIP or font file up to 10 MB.'});
 let previewData;
 if(imageExtensions.has(extension)){try{previewData=await createBrandPreview(req.body);}catch{return res.status(400).json({error:'This image could not be read. Upload a valid PNG, JPEG or SVG file.'});}}
 const resource=await Resource.create({...(previewData?{previewData,hasPreview:true}:{}),title,description,category:body.category,brand:body.brand,published:body.published===true,fileName:name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-140),extension,fileSize:req.body.length,fileData:req.body,createdBy:req.user._id});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'BRAND_RESOURCE_CREATED',targetEntity:'BrandResource',targetId:resource._id,metadata:{published:resource.published}});
 res.status(201).json({resource:serialize(resource)});
 }catch(error){next(error);}};
exports.publish=async(req,res,next)=>{try{
 if(!mongoose.Types.ObjectId.isValid(req.params.id)||typeof req.body.published!=='boolean')return res.status(400).json({error:'Invalid resource update.'});
 const resource=await Resource.findOneAndUpdate({_id:req.params.id,archived:false},{$set:{published:req.body.published}},{new:true});
 if(!resource)return res.status(404).json({error:'Resource not found.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'BRAND_RESOURCE_PUBLICATION_CHANGED',targetEntity:'BrandResource',targetId:resource._id,metadata:{published:resource.published}});
 res.json({resource:serialize(resource)});
 }catch(error){next(error);}};
exports.download=async(req,res,next)=>{try{
 if(!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(400).json({error:'Invalid resource.'});
 const resource=await Resource.findOne({...(req.brandScope?{brand:req.brandScope}:{}),_id:req.params.id,published:true,archived:false}).select('+fileData');
 if(!resource?.fileData?.length)return res.status(404).json({error:'This resource is not available.'});
 res.set({'Cache-Control':'private, no-store','Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Disposition':`attachment; filename="${resource.fileName}"`});
 logAuditEvent({actorId:req.agency?._id||req.user._id,actorRole:req.agency?'agency_viewer':req.user.role,action:'BRAND_RESOURCE_DOWNLOADED',targetEntity:'BrandResource',targetId:resource._id});
 res.send(resource.fileData);
 }catch(error){next(error);}};
exports.validFile=validFile;

// Publish only a smaller raster preview. Original downloads retain their Admin gate.
exports.preview=async(req,res,next)=>{try{
 if(!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(400).json({error:'Invalid resource.'});
 const resource=await Resource.findOne({...(req.brandScope?{brand:req.brandScope}:{}),_id:req.params.id,published:true,archived:false}).select('+previewData');
 if(!resource)return res.status(404).json({error:'Preview not available.'});
 let bytes=resource.previewData;
 if(!bytes?.length&&imageExtensions.has(resource.extension)){
   const id=String(resource._id);
   if(!pendingPreviews.has(id))pendingPreviews.set(id,(async()=>{
     const source=await Resource.findOne({_id:id,published:true,archived:false}).select('+fileData');
     if(!source?.fileData?.length)return null;
     const preview=await createBrandPreview(source.fileData);
     const saved=await Resource.updateOne({_id:id,published:true,archived:false},{$set:{previewData:preview,hasPreview:true}},{timestamps:false});
     return saved.matchedCount===0?null:preview;
   })().catch(()=>null).finally(()=>pendingPreviews.delete(id)));
   bytes=await pendingPreviews.get(id);
 }
 if(!bytes?.length)return res.status(404).json({error:'Preview not available. Ask a Super Admin to add a preview image.'});
 res.set({'Content-Type':'image/png','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Disposition':'inline; filename="brand-preview.png"'});
 res.send(bytes);
 }catch(error){next(error);}};
exports.uploadPreview=async(req,res,next)=>{try{
 if(!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(400).json({error:'Invalid resource.'});
 let extension;try{extension=decodeURIComponent(req.get('x-file-name')||'').split('.').pop().toLowerCase();}catch{return res.status(400).json({error:'Invalid preview filename.'});}
 if(!imageExtensions.has(extension)||!validFile(req.body,extension))return res.status(400).json({error:'Choose a PNG, JPEG or SVG preview up to 10 MB.'});
 let previewData;try{previewData=await createBrandPreview(req.body);}catch{return res.status(400).json({error:'This preview image could not be read.'});}
 const resource=await Resource.findOneAndUpdate({_id:req.params.id,archived:false},{$set:{previewData,hasPreview:true}},{new:true});
 if(!resource)return res.status(404).json({error:'Resource not found.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'BRAND_RESOURCE_PREVIEW_UPDATED',targetEntity:'BrandResource',targetId:resource._id});
 res.json({resource:serialize(resource)});
 }catch(error){next(error);}};
