const mongoose=require('mongoose');
module.exports=mongoose.model('BrandColour',new mongoose.Schema({
 name:{type:String,required:true,maxlength:100},hex:{type:String,required:true,match:/^#[0-9A-F]{6}$/},
 brand:{type:String,enum:['kbz_bank','kbz_pay','kbz_comms'],required:true},
 group:{type:String,enum:['core','secondary','accent','additional'],default:'core'},
 cmyk:{type:[Number],default:null,validate:value=>value===null||(value.length===4&&value.every(number=>Number.isFinite(number)&&number>=0&&number<=100))},pantone:{type:String,default:'',maxlength:80},
 usage:{type:String,default:'',maxlength:1000},order:{type:Number,default:0},published:{type:Boolean,default:false},
 createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}
},{timestamps:true}));
