const mongoose=require('mongoose');
const order=new mongoose.Schema({
 requestId:{type:String,required:true},customerId:{type:mongoose.Schema.Types.ObjectId,required:true},customerName:{type:String,required:true},customerDepartment:{type:String,maxLength:160,default:''},productName:String,
 quantity:{type:Number,required:true},unitPrice:{type:Number,required:true},total:{type:Number,required:true},note:String,
 status:{type:String,enum:['pending','accepted','fulfilled','cancelled'],default:'pending'},createdAt:{type:Date,default:Date.now},updatedAt:{type:Date,default:Date.now}
},{_id:false});
const schema=new mongoose.Schema({
 createFingerprint:{type:String,select:false},
 name:{type:String,required:true,maxLength:120},category:{type:String,maxLength:80},description:{type:String,maxLength:1500},designDetails:{type:String,maxLength:3000},
 contents:[{name:String,quantity:Number,_id:false}],price:{type:Number,required:true,min:0},stock:{type:Number,default:0,min:0},reserved:{type:Number,default:0,min:0},sold:{type:Number,default:0,min:0},
 archived:{type:Boolean,default:false},imageData:{type:Buffer,select:false},hasImage:{type:Boolean,default:false},orders:{type:[order],select:false,default:[]},version:{type:Number,default:0},createdBy:mongoose.Schema.Types.ObjectId
},{timestamps:true});
module.exports=mongoose.model('GiftSet',schema);
