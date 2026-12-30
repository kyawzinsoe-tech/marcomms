const {spawn}=require('node:child_process');
const path=require('node:path');
const documentExtensions=new Set(['ttf','otf','woff','woff2','ai','psd','pdf']);
let active=0;const waiting=[];
async function createDocumentPreview(bytes,extension){
 if(!documentExtensions.has(extension)||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>10*1024*1024)throw Error('No automatic preview.');
 if(active){if(waiting.length>=4)throw Error('Preview queue is busy.');await new Promise(resolve=>waiting.push(resolve));}else active++;
 try{return await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['--max-old-space-size=160',path.join(__dirname,'documentPreviewWorker.js'),extension],{env:{PATH:process.env.PATH||'',NODE_ENV:'production'},stdio:['pipe','pipe','ignore']});
  let settled=false,size=0;const chunks=[];
  const finish=(error,result)=>{if(settled)return;settled=true;clearTimeout(timer);child.kill('SIGKILL');error?reject(error):resolve(result);};
  const timer=setTimeout(()=>finish(Error('Preview timed out.')),12000);
  child.stdout.on('data',chunk=>{size+=chunk.length;if(size>2*1024*1024)return finish(Error('Preview too large.'));chunks.push(chunk);});
  child.on('error',error=>finish(error));child.on('close',code=>{const output=Buffer.concat(chunks);finish(code!==0||!output.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?Error('Automatic preview unavailable.'):null,output);});
  child.stdin.on('error',()=>{});child.stdin.end(bytes);
 });}finally{const next=waiting.shift();if(next)next();else active--;}
}
module.exports={createDocumentPreview,documentExtensions};
