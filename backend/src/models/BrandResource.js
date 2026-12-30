const mongoose=require('mongoose');
module.exports=mongoose.model('BrandResource',new mongoose.Schema({
 title:{type:String,required:true,maxlength:160},
 description:{type:String,default:'',maxlength:1600},
 category:{type:String,enum:['Logo','Typography','Colour','Imagery','Layout','Templates','Guidelines'],required:true},
 brand:{type:String,enum:['kbz_bank','kbz_pay','kbz_comms'],default:'kbz_bank'},
 published:{type:Boolean,default:false},archived:{type:Boolean,default:false},
 fileName:{type:String,required:true},extension:{type:String,required:true},fileSize:{type:Number,required:true},
 fileData:{type:Buffer,required:true,select:false},
 previewData:{type:Buffer,select:false},hasPreview:{type:Boolean,default:false},previewVersion:{type:Number,default:0},
 createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}
},{timestamps:true}));
