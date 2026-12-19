const sharp=require('sharp');
const imageExtensions=new Set(['png','jpg','jpeg','svg']);
// Keep image processing within the web service's memory budget.
sharp.cache({memory:16,files:0,items:32});
sharp.concurrency(1);
let active=0;
const waiting=[];
async function acquire(){
 if(active<2){active++;return;}
 if(waiting.length>=10)throw Error('Preview generation is busy.');
 await new Promise(resolve=>waiting.push(resolve));
}
function release(){const next=waiting.shift();if(next)next();else active--;}
async function createBrandPreview(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>10*1024*1024)throw Error('Invalid preview image.');
 await acquire();
 try{return await sharp(bytes,{limitInputPixels:20*1000*1000,density:96}).rotate().resize({width:480,height:280,fit:'inside',withoutEnlargement:true}).png({compressionLevel:9}).toBuffer();}
 finally{release();}
}
module.exports={createBrandPreview,imageExtensions};
