const mongoose=require('mongoose');
const Colour=require('../models/BrandColour');
const {logAuditEvent}=require('../utils/auditLogger');
const brands=['kbz_bank','kbz_pay','kbz_comms'],groups=['core','secondary','accent','additional'];
function colourFields(body){
 if(!body||typeof body!=='object')throw Error('Invalid colour details.');
 const name=typeof body.name==='string'?body.name.trim():'';
 const hex=typeof body.hex==='string'?'#'+body.hex.trim().replace(/^#/,'').toUpperCase():'';
 if(!name||name.length>100||!/^#[0-9A-F]{6}$/.test(hex)||!brands.includes(body.brand)||!groups.includes(body.group))throw Error('Add a name, valid 6-digit HEX, business unit and palette group.');
 let cmyk=null;
 if(body.cmyk!==null&&body.cmyk!==undefined&&body.cmyk!==''){
  cmyk=Array.isArray(body.cmyk)?body.cmyk:typeof body.cmyk==='string'?body.cmyk.trim().split(/[,\s]+/).map(Number):[];
  if(cmyk.length!==4||cmyk.some(value=>typeof value!=='number'||!Number.isFinite(value)||value<0||value>100))throw Error('CMYK needs four values from 0 to 100.');
 }
 const pantone=typeof body.pantone==='string'?body.pantone.trim():'';
 const usage=typeof body.usage==='string'?body.usage.trim():'';
 const order=body.order===undefined?0:Number(body.order);
 if(pantone.length>80||usage.length>1000||!Number.isInteger(order)||order<0||order>9999||typeof body.published!=='boolean')throw Error('Check the print values, usage notes, sort order and publish selection.');
 return {name,hex,brand:body.brand,group:body.group,cmyk,pantone,usage,order,published:body.published};
}
const serialize=colour=>({id:String(colour._id),name:colour.name,hex:colour.hex,rgb:[1,3,5].map(offset=>parseInt(colour.hex.slice(offset,offset+2),16)),brand:colour.brand,group:colour.group,cmyk:colour.cmyk||null,pantone:colour.pantone||'',usage:colour.usage||'',order:colour.order,published:colour.published});
exports.list=async(req,res,next)=>{try{
 if(req.query.brand&&!brands.includes(req.query.brand))return res.status(400).json({error:'Choose a valid business unit.'});
 const rows=await Colour.find({...(!req.brandColourManagement?{published:true}:{}),...(req.query.brand?{brand:req.query.brand}:{})}).select('-createdBy').sort({order:1,createdAt:1});
 res.set('Cache-Control',req.brandColourManagement?'no-store':'public, max-age=0, must-revalidate');res.json({colours:rows.map(serialize)});
 }catch(error){next(error);}};
exports.save=async(req,res,next)=>{try{
 let fields;try{fields=colourFields(req.body);}catch(error){return res.status(400).json({error:error.message});}
 if(req.params.id&&!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(400).json({error:'Invalid colour.'});
 const colour=req.params.id?await Colour.findByIdAndUpdate(req.params.id,{$set:fields},{new:true,runValidators:true}):await Colour.create({...fields,createdBy:req.user._id});
 if(!colour)return res.status(404).json({error:'Colour not found.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:req.params.id?'BRAND_COLOUR_UPDATED':'BRAND_COLOUR_CREATED',targetEntity:'BrandColour',targetId:colour._id,metadata:{published:colour.published}});
 res.status(req.params.id?200:201).json({colour:serialize(colour)});
 }catch(error){next(error);}};
exports.colourFields=colourFields;
exports.serialize=serialize;
