const mongoose=require('mongoose');
const Resource=require('../models/BrandResource');
const {createBrandPreview,imageExtensions}=require('../services/brandPreview');
const {createDocumentPreview,documentExtensions}=require('../services/documentPreview');
const pendingPreviews=new Map();
const {logAuditEvent}=require('../utils/auditLogger');
const categories=['Logo','Typography','Colour','Imagery','Layout','Templates','Guidelines'];
const brands=['kbz_bank','kbz_pay','kbz_comms'];
const MAX_BYTES=10*1024*1024;
const allowed=new Set(['png','jpg','jpeg','svg','pdf','zip','woff','woff2','ttf','otf','ai','psd']);
function validFile(bytes,extension){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX_BYTES||!allowed.has(extension))return false;
 const start=bytes.subarray(0,16);
 if(extension==='psd')return bytes.length>=26&&start.toString('ascii',0,4)==='8BPS'&&bytes.readUInt16BE(4)===1;
 if(extension==='ai')return bytes.subarray(0,1024).includes(Buffer.from('%PDF-'))||start.toString('ascii').startsWith('%!PS-Adobe');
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
const serialize=r=>({id:String(r._id),title:r.title,description:r.description,category:r.category,brand:r.brand,fileType:r.extension.toUpperCase(),fileSize:r.fileSize,published:r.published,archived:!!r.archived,previewVersion:r.previewVersion||0,previewUrl:r.published&&(r.hasPreview||imageExtensions.has(r.extension))?`/api/brand-identity/resources/${r._id}/preview?quality=2&v=${encodeURIComponent(String(r.updatedAt||''))}`:null,updatedAt:r.updatedAt});
exports.list=async(req,res,next)=>{try{const resources=await Resource.find({...(req.brandScope?{brand:req.brandScope}:{}),...(req.brandManagement&&req.query?.includeDeleted==='true'?{}:{archived:false}),...(req.brandManagement?{}:{published:true})}).select('-fileData -previewData -fileName -createdBy').sort({updatedAt:-1});res.set('Cache-Control','private, no-store');res.json({resources:resources.map(serialize)});}catch(error){next(error);}};
exports.upload=async(req,res,next)=>{try{
 let body;try{const encoded=req.get('x-brand-metadata')||'';if(encoded.length>12000)throw Error();body=JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return res.status(400).json({error:'Invalid resource details.'});}
 const title=typeof body.title==='string'?body.title.trim():'';
 const description=typeof body.description==='string'?body.description.trim():'';
 const name=typeof body.fileName==='string'?body.fileName:'';
 const extension=name.split('.').pop().toLowerCase();
 if(!title||title.length>160||description.length>1600||!categories.includes(body.category)||!brands.includes(body.brand)||!validFile(req.body,extension))return res.status(400).json({error:'Add a title, category and valid PNG, JPG, SVG, PDF, AI, PSD, ZIP or font file up to 10 MB.'});
 let previewData,previewWarning='';
 if(imageExtensions.has(extension)){try{previewData=await createBrandPreview(req.body);}catch{return res.status(400).json({error:'This image could not be read. Upload a valid PNG, JPEG or SVG file.'});}}
 if(documentExtensions.has(extension)){try{previewData=await createDocumentPreview(req.body,extension);}catch{previewWarning='Original saved. Automatic preview unavailable; add a separate PNG, JPG or SVG preview image.';}}
 const resource=await Resource.create({...(previewData?{previewData,hasPreview:true,previewVersion:2}:{}),title,description,category:body.category,brand:body.brand,published:body.published===true,fileName:name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-140),extension,fileSize:req.body.length,fileData:req.body,createdBy:req.user._id});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'BRAND_RESOURCE_CREATED',targetEntity:'BrandResource',targetId:resource._id,metadata:{published:resource.published}});
 res.status(201).json({resource:serialize(resource),previewWarning});
 }catch(error){next(error);}};
function editFields(body,allowRestore=false){
 if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Invalid resource update.');
 const fields={};
 if('title' in body){if(typeof body.title!=='string'||!body.title.trim()||body.title.trim().length>160)throw Error('Enter a title up to 160 characters.');fields.title=body.title.trim();}
 if('description' in body){if(typeof body.description!=='string'||body.description.trim().length>1600)throw Error('Description must be up to 1600 characters.');fields.description=body.description.trim();}
 if('category' in body){if(!categories.includes(body.category))throw Error('Select a valid category.');fields.category=body.category;}
 if('brand' in body){if(!brands.includes(body.brand))throw Error('Select a valid brand.');fields.brand=body.brand;}
 if('published' in body){if(typeof body.published!=='boolean')throw Error('Invalid publication status.');fields.published=body.published;}
 if('archived' in body){if(!allowRestore||body.archived!==false)throw Error('Use Delete to remove a resource.');fields.archived=false;fields.published=false;}
 return fields;
}
exports.publish=async(req,res,next)=>{try{
 if(!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(400).json({error:'Invalid resource update.'});
 let fields;try{fields=editFields(req.body,true);}catch(e){return res.status(400).json({error:e.message});}
 if(!Object.keys(fields).length)return res.status(400).json({error:'No valid resource changes.'});
 const restoring=req.body.archived===false;
 const resource=await Resource.findOneAndUpdate({_id:req.params.id,archived:restoring?true:false},{$set:fields},{new:true,runValidators:true});
 if(!resource)return res.status(404).json({error:'Resource not found.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:restoring?'BRAND_RESOURCE_RESTORED':'BRAND_RESOURCE_UPDATED',targetEntity:'BrandResource',targetId:resource._id});
 res.json({resource:serialize(resource)});
 }catch(error){next(error);}};
exports.replace=async(req,res,next)=>{try{
 if(!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(400).json({error:'Invalid resource.'});
 let body,fields;
 try{const encoded=req.get('x-brand-metadata')||'';if(encoded.length>12000)throw Error();body=JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));fields=editFields(body);}catch{return res.status(400).json({error:'Invalid resource details.'});}
 let previewWarning='';
 const originalLength=body.originalBytes,previewLength=body.previewBytes;
 if(!Number.isSafeInteger(originalLength)||!Number.isSafeInteger(previewLength)||originalLength<0||previewLength<0||originalLength>MAX_BYTES||previewLength>MAX_BYTES||originalLength+previewLength===0||!Buffer.isBuffer(req.body)||req.body.length!==originalLength+previewLength)return res.status(400).json({error:'Choose valid replacement files up to 10 MB each.'});
 if(originalLength){
  const name=typeof body.fileName==='string'?body.fileName:'',extension=name.split('.').pop().toLowerCase(),bytes=req.body.subarray(0,originalLength);
  if(!validFile(bytes,extension))return res.status(400).json({error:'Invalid replacement original file.'});
  Object.assign(fields,{fileData:bytes,fileSize:bytes.length,fileName:name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-140),extension,previewData:null,hasPreview:false});
  if(imageExtensions.has(extension)){try{fields.previewData=await createBrandPreview(bytes);fields.hasPreview=true;fields.previewVersion=2;}catch{return res.status(400).json({error:'This replacement image could not be read.'});}}
 }
 if(originalLength&&documentExtensions.has(fields.extension)){try{fields.previewData=await createDocumentPreview(fields.fileData,fields.extension);fields.hasPreview=true;fields.previewVersion=2;}catch{previewWarning='Original saved. Automatic preview unavailable; add a separate preview image.';}}
 if(previewLength){
  const extension=typeof body.previewName==='string'?body.previewName.split('.').pop().toLowerCase():'',bytes=req.body.subarray(originalLength);
  if(!imageExtensions.has(extension)||!validFile(bytes,extension))return res.status(400).json({error:'Invalid replacement preview image.'});
  try{fields.previewData=await createBrandPreview(bytes);fields.hasPreview=true;fields.previewVersion=2;}catch{return res.status(400).json({error:'This preview image could not be read.'});}
 }
 const resource=await Resource.findOneAndUpdate({_id:req.params.id,archived:false},{$set:fields},{new:true,runValidators:true});
 if(!resource)return res.status(404).json({error:'Resource not found.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'BRAND_RESOURCE_UPDATED',targetEntity:'BrandResource',targetId:resource._id,metadata:{originalReplaced:!!originalLength,previewReplaced:!!previewLength}});
 res.json({resource:serialize(resource),previewWarning:previewLength?'':previewWarning});
 }catch(error){next(error);}};
exports.remove=async(req,res,next)=>{try{
 if(!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(400).json({error:'Invalid resource.'});
 const resource=await Resource.findOneAndUpdate({_id:req.params.id,archived:false},{$set:{archived:true,published:false}},{new:true});
 if(!resource)return res.status(404).json({error:'Resource not found.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'BRAND_RESOURCE_DELETED',targetEntity:'BrandResource',targetId:resource._id});
 res.json({ok:true,message:'Resource deleted. It can be restored from Deleted resources.'});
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
 const resource=await Resource.findOneAndUpdate({_id:req.params.id,archived:false},{$set:{previewData,hasPreview:true,previewVersion:2}},{new:true});
 if(!resource)return res.status(404).json({error:'Resource not found.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'BRAND_RESOURCE_PREVIEW_UPDATED',targetEntity:'BrandResource',targetId:resource._id});
 res.json({resource:serialize(resource)});
 }catch(error){next(error);}};

exports.generatePreview=async(req,res,next)=>{try{
 let extension;try{extension=decodeURIComponent(req.get('x-file-name')||'').split('.').pop().toLowerCase();}catch{return res.status(400).json({error:'Invalid filename.'});}
 if(!validFile(req.body,extension))return res.status(400).json({error:'Choose a valid file up to 10 MB.'});
 if(!documentExtensions.has(extension))return res.status(422).json({error:'Add a separate PNG, JPG or SVG preview image.'});
 let bytes;try{bytes=await createDocumentPreview(req.body,extension);}catch{return res.status(422).json({error:'Auto Preview unavailable for this file. Add a separate PNG, JPG or SVG preview image.'});}
 res.set({'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.send(bytes);
 }catch(error){next(error);}};

exports.regeneratePreview=async(req,res,next)=>{try{
 if(!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(400).json({error:'Invalid resource.'});
 const source=await Resource.findOne({_id:req.params.id,archived:false}).select('+fileData');
 if(!source?.fileData?.length)return res.status(404).json({error:'Resource not found.'});
 let previewData;
 try{previewData=imageExtensions.has(source.extension)?await createBrandPreview(source.fileData):await createDocumentPreview(source.fileData,source.extension);}catch{return res.status(422).json({error:'Cannot regenerate this file. Upload a high-resolution PNG, JPG or SVG preview image.'});}
 const resource=await Resource.findOneAndUpdate({_id:source._id,archived:false,...(source.updatedAt?{updatedAt:source.updatedAt}:{})},{$set:{previewData,hasPreview:true,previewVersion:2}},{new:true});
 if(!resource)return res.status(409).json({error:'Resource changed. Refresh and try again.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'BRAND_RESOURCE_PREVIEW_UPDATED',targetEntity:'BrandResource',targetId:source._id});
 res.json({resource:serialize(resource)});
 }catch(error){next(error);}};
