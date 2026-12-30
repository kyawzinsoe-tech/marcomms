const {test,mock,afterEach}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sharp=require('sharp');const {createDocumentPreview}=require('../services/documentPreview');
function pdfFixture(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 320 180] /Resources << >> /Contents 4 0 R >>'];
 const content='0.1 0.4 0.8 rg 20 20 280 140 re f';objects.push('<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream');let text='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(text));text+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const start=Buffer.byteLength(text);text+='xref\n0 5\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF';return Buffer.from(text);
}
async function check(bytes){const m=await sharp(bytes).metadata();assert.equal(m.format,'png');assert.ok(m.width<=1920&&m.height<=1200);}
test('font produces a raster specimen; PDF-compatible AI and PDF produce page one',async()=>{
 const font=fs.readFileSync(path.resolve(__dirname,'../../../frontend/node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2'));
 await check(await createDocumentPreview(font,'woff2'));
 await check(await createDocumentPreview(pdfFixture(),'ai'));await check(await createDocumentPreview(pdfFixture(),'pdf'));
});
test('PSD uses a saved composite when no thumbnail exists',async()=>{
 const {writePsdBuffer}=require('ag-psd');const data=new Uint8ClampedArray(20*10*4);for(let i=0;i<data.length;i+=4){data[i]=20;data[i+1]=140;data[i+2]=80;data[i+3]=255;}
 const psd=writePsdBuffer({width:20,height:10,imageData:{width:20,height:10,data}},{generateThumbnail:false});await check(await createDocumentPreview(psd,'psd'));
});
test('unsupported, corrupted, oversized and non-PDF AI return fallback without breaking conversion',async()=>{
 for(const [bytes,extension] of [[Buffer.from('%!PS-Adobe-3.0'),'ai'],[Buffer.from('broken'),'psd'],[Buffer.from('broken'),'ttf'],[Buffer.alloc(10*1024*1024+1),'ai']])await assert.rejects(createDocumentPreview(bytes,extension));
 await check(await createDocumentPreview(pdfFixture(),'ai'));
});


test('PSD embedded JPEG thumbnail works even when a large composite is not decoded',async()=>{
 const jpg=await sharp({create:{width:50,height:30,channels:3,background:'#005baa'}}).jpeg().toBuffer();
 const header=Buffer.alloc(26);header.write('8BPS');header.writeUInt16BE(1,4);header.writeUInt16BE(3,12);header.writeUInt32BE(30000,14);header.writeUInt32BE(30000,18);header.writeUInt16BE(8,22);header.writeUInt16BE(3,24);
 const thumb=Buffer.alloc(28);thumb.writeUInt32BE(1,0);thumb.writeUInt32BE(50,4);thumb.writeUInt32BE(30,8);
 const block=Buffer.concat([Buffer.from('8BIM'),Buffer.from([4,12,0,0]),Buffer.alloc(4),thumb,jpg,...((28+jpg.length)%2?[Buffer.alloc(1)]:[])]);block.writeUInt32BE(28+jpg.length,8);
 const length=Buffer.alloc(4);length.writeUInt32BE(block.length);const psd=Buffer.concat([header,Buffer.alloc(4),length,block]);await check(await createDocumentPreview(psd,'psd'));
});

afterEach(()=>mock.restoreAll());
test('upload saves original bytes with generated preview; unsupported AI remains downloadable with manual fallback',async()=>{
 const c=require('../controllers/brandIdentityController'),Resource=require('../models/BrandResource');let saved;
 mock.method(Resource,'create',async doc=>{saved=doc;return{_id:'507f1f77bcf86cd799439011',...doc};});
 const response=()=>({statusCode:200,status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;}});
 const upload=async(bytes,name)=>{const r=response();await c.upload({body:bytes,get:()=>Buffer.from(JSON.stringify({title:'TEST '+name,description:'',category:'Layout',brand:'kbz_bank',published:true,fileName:name})).toString('base64'),user:{_id:'507f1f77bcf86cd799439011',role:'super_admin'}},r,e=>{throw e;});return r;};
 const pdf=pdfFixture(),good=await upload(pdf,'fixture.ai');assert.equal(good.statusCode,201);assert.deepEqual(saved.fileData,pdf);assert.equal(saved.hasPreview,true);await check(saved.previewData);assert.match(good.body.resource.previewUrl,/preview/);
 const legacy=Buffer.from('%!PS-Adobe-3.0 legacy Illustrator fixture'),fallback=await upload(legacy,'legacy.ai');assert.equal(fallback.statusCode,201);assert.deepEqual(saved.fileData,legacy);assert.equal(saved.hasPreview,undefined);assert.match(fallback.body.previewWarning,/separate/);
});
