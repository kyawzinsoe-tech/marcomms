const mongoose=require('mongoose');
const Account=mongoose.model('AgencyAccount',new mongoose.Schema({name:{type:String,required:true,maxlength:120},email:{type:String,required:true,unique:true,lowercase:true,trim:true},brand:{type:String,enum:['kbz_bank','kbz_pay'],required:true},passwordHash:{type:String,select:false},active:{type:Boolean,default:true},expiresAt:{type:Date,required:true},version:{type:Number,default:0},inviteHash:{type:String,select:false},inviteExpires:Date,createdBy:mongoose.Schema.Types.ObjectId},{timestamps:true}));
const Session=mongoose.model('AgencySession',new mongoose.Schema({accountId:{type:mongoose.Schema.Types.ObjectId,required:true},tokenHash:{type:String,unique:true,required:true},csrf:{type:String,required:true},version:Number,expiresAt:{type:Date,required:true},lastSeenAt:{type:Date,default:Date.now}},{timestamps:true}));
Session.schema.index({expiresAt:1},{expireAfterSeconds:0});
module.exports={Account,Session};
