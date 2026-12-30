// File conversion runs in a disposable process with a deadline and heap limit.
const sharp=require('sharp');
sharp.cache(false);sharp.concurrency(1);
const MAX=10*1024*1024,PIXELS=20*1000*1000;
async function png(bytes){return sharp(bytes,{limitInputPixels:PIXELS}).resize({width:1920,height:1200,fit:'inside',withoutEnlargement:true}).png().toBuffer();}
function psdThumbnail(bytes){
 let offset=26;
 const section=()=>{if(offset+4>bytes.length)throw Error();const length=bytes.readUInt32BE(offset);offset+=4;if(length>bytes.length-offset)throw Error();const start=offset;offset+=length;return{start,end:offset};};
 section();const resources=section();let p=resources.start;
 while(p+12<=resources.end){if(bytes.toString('ascii',p,p+4)!=='8BIM')break;const id=bytes.readUInt16BE(p+4);p+=6;const n=bytes[p];p+=1+n+((1+n)%2);if(p+4>resources.end)break;const size=bytes.readUInt32BE(p);p+=4;if(size>resources.end-p)break;
  if(id===1036&&size>28&&bytes.readUInt32BE(p)===1)return bytes.subarray(p+28,p+size);
  p+=size+(size%2);
 }
 return null;
}
async function render(bytes,extension){
 if(extension==='psd'){
  if(bytes.length<26||bytes.toString('ascii',0,4)!=='8BPS'||bytes.readUInt16BE(4)!==1)throw Error();
  const thumbnail=psdThumbnail(bytes);
  const width=bytes.readUInt32BE(18),height=bytes.readUInt32BE(14);if(!width||!height||width*height>PIXELS){if(thumbnail)return png(thumbnail);throw Error();}
  try{const {readPsd,initializeCanvas}=require('ag-psd');initializeCanvas((w,h)=>require('@napi-rs/canvas').createCanvas(w,h));const psd=readPsd(bytes,{skipLayerImageData:true,skipThumbnail:true,useImageData:true});const image=psd.imageData;if(!image?.data)throw Error();
  return sharp(Buffer.from(image.data.buffer,image.data.byteOffset,image.data.byteLength),{raw:{width:image.width,height:image.height,channels:4},limitInputPixels:PIXELS}).resize({width:1920,height:1200,fit:'inside',withoutEnlargement:true}).png().toBuffer();}catch(error){if(thumbnail)return png(thumbnail);throw error;}
 }
 if(['ttf','otf','woff','woff2'].includes(extension)){
  const font=require('fontkit').create(bytes);let strings=['Aa Bb Cc 0123456789','The quick brown fox','မြန်မာစာ နမူနာ'];
  strings=strings.filter(text=>[...text].some(c=>c!==' '&&font.hasGlyphForCodePoint(c.codePointAt(0))));
  if(!strings.length)strings=[String.fromCodePoint(...font.characterSet.filter(c=>c>32&&c<=0x10ffff).slice(0,18))];
  const paths=[];let baseline=70;
  for(const text of strings.slice(0,3)){const run=font.layout(text);if(run.glyphs.length>160)throw Error();const width=run.positions.reduce((n,p)=>n+p.xAdvance,0);const scale=Math.min(42/font.unitsPerEm,440/Math.max(1,width));let x=20;
   run.glyphs.forEach((glyph,i)=>{const pos=run.positions[i],d=glyph.path.toSVG();if(d.length>250000)throw Error();paths.push(`<path transform="translate(${x+pos.xOffset*scale} ${baseline-pos.yOffset*scale}) scale(${scale} ${-scale})" d="${d}"/>`);x+=pos.xAdvance*scale;});baseline+=75;
  }
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1120" viewBox="0 0 480 280"><rect width="1920" height="1120" viewBox="0 0 480 280" fill="white"/><g fill="#172d40">'+paths.join('')+'</g></svg>';if(svg.length>2*1024*1024)throw Error();return png(Buffer.from(svg));
 }
 if(extension==='ai'||extension==='pdf'){
  if(!bytes.subarray(0,1024).includes(Buffer.from('%PDF-')))throw Error('Save AI with PDF compatibility.');
  const canvas=require('@napi-rs/canvas');globalThis.DOMMatrix=canvas.DOMMatrix;globalThis.Path2D=canvas.Path2D;globalThis.ImageData=canvas.ImageData;
  // No remote resources are required to render the first page of an uploaded document.
  globalThis.fetch=async()=>{throw Error('External resource unavailable');};
  const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');const path=require('node:path');const root=path.dirname(require.resolve('pdfjs-dist/package.json'));
  const task=pdfjs.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useSystemFonts:false,disableFontFace:true,disableAutoFetch:true,isOffscreenCanvasSupported:false,maxImageSize:PIXELS,standardFontDataUrl:root+'/standard_fonts/',cMapUrl:root+'/cmaps/',cMapPacked:true,verbosity:0});
  try{const doc=await task.promise,page=await doc.getPage(1),base=page.getViewport({scale:1}),scale=Math.min(1920/base.width,1200/base.height);if(!Number.isFinite(scale)||scale<=0)throw Error();const viewport=page.getViewport({scale}),surface=canvas.createCanvas(Math.max(1,Math.ceil(viewport.width)),Math.max(1,Math.ceil(viewport.height)));
   await page.render({canvasContext:surface.getContext('2d'),viewport,background:'white'}).promise;return surface.toBuffer('image/png');
  }finally{await task.destroy();}
 }
 throw Error('Unsupported preview format.');
}
let chunks=[],length=0;process.stdin.on('data',chunk=>{length+=chunk.length;if(length>MAX)process.exit(1);chunks.push(chunk);});
process.stdin.on('end',async()=>{try{let output=await render(Buffer.concat(chunks),process.argv[2]);if(output.length>2*1024*1024)output=await sharp(output).resize({width:960,height:600,fit:'inside',withoutEnlargement:true}).png().toBuffer();if(output.length>2*1024*1024)throw Error();process.stdout.write(output,()=>process.exit(0));}catch{process.exit(1);}});
