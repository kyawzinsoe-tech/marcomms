const mongoose=require('mongoose');
const defaults=['Today Urgent','Tomorrow','Main Campaign','WIP','Video & Photo','KBZ Bank','KBZPay','Comms Team','Pay & Bank Seasonal','MiniApp','KBZPay Market'];
const schema=new mongoose.Schema({_id:{type:String,default:'important-work'},columns:{type:[{_id:false,key:{type:String,maxlength:120,required:true},name:{type:String,required:true,maxlength:80}}],default:()=>defaults.map(key=>({key,name:key}))}},{timestamps:true,optimisticConcurrency:true});
module.exports=mongoose.model('WorkBoard',schema);module.exports.defaults=defaults;
