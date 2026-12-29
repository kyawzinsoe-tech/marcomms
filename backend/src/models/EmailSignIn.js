const mongoose=require('mongoose');
module.exports=mongoose.model('EmailSignIn',new mongoose.Schema({_id:mongoose.Schema.Types.ObjectId,tokenHash:{type:String,required:true},credentialVersion:Number,requestedAt:Date,expiresAt:{type:Date,required:true,expires:0}}));
