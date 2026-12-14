const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 userId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,unique:true},
 secret:{type:String,select:false},pendingSecret:{type:String,select:false},pendingExpires:Date,
 enabled:{type:Boolean,default:false},lastStep:{type:Number,default:-1},
 recoveryHashes:{type:[String],select:false},
 passkeys:{type:[{id:String,publicKey:Buffer,counter:Number,transports:[String]}],default:[],select:false}
},{timestamps:true});
module.exports=mongoose.model('AdminSecurity',schema);
