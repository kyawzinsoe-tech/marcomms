import {wrapMockupText} from '../utils/mockupText';
const FONT='Inter,"Noto Sans Myanmar",sans-serif';
export const GIFT_SET_SAMPLE={category:'Corporate Gift Set',name:'Executive Gift Set',items:'မှတ်စုစာအုပ် × 1\nဘောပင် × 1\nရေဘူး × 1\nလက်ဆောင်ဘူး × 1',price:'45000'};
export function parseGiftSetItems(text){
 const lines=String(text||'').split('\n').map(s=>s.trim()).filter(Boolean);
 if(!lines.length||lines.length>8)throw Error('Add 1–8 items, one per line.');
 return lines.map(line=>{const normalized=line.replace(/[၀-၉]/g,c=>String(c.charCodeAt(0)-0x1040));const match=normalized.match(/^(.*?)\s*[×x]\s*(\d+)\s*$/i);const name=(match?match[1]:line).trim(),quantity=match?Number(match[2]):1;
  if(!name||name.length>100||quantity<1||quantity>100000)throw Error('Use item names up to 100 characters and quantities from 1 to 100000.');return{name,quantity};
 });
}
export function formatGiftSetPrice(value){const price=Number(value);if(!Number.isFinite(price)||price<0||price>1e12)throw Error('Enter a price from 0 to 1,000,000,000,000.');return 'MMK '+new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(price)}
function textWithin(ctx,text,x,y,width){let result=text;while(ctx.measureText(result).width>width&&result.length>1)result=result.slice(0,-2)+'…';ctx.fillText(result,x,y)}
export function renderGiftSetPoster(canvas,details,image,fit='contain'){
 const items=parseGiftSetItems(details.items),price=formatGiftSetPrice(details.price),ctx=canvas.getContext('2d');ctx.font=`700 72px ${FONT}`;
 const titleLines=wrapMockupText(details.name||'Gift Set',s=>ctx.measureText(s).width,952).slice(0,2),imageTop=232+(titleLines.length-1)*80,imageHeight=500,contentsY=imageTop+imageHeight+60,rowsY=contentsY+65,totalY=rowsY+items.length*50+30,priceY=totalY+40;
 canvas.width=1080;canvas.height=Math.max(1350,Math.ceil(priceY+218));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 const rect=(x,y,w,h,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
 ctx.font=`600 30px ${FONT}`;const pill=Math.min(760,ctx.measureText(details.category||'Gift Set').width+42);rect(64,52,pill,58,20,'#e8f0ff');ctx.fillStyle='#0b3c8a';textWithin(ctx,details.category||'Gift Set',85,92,pill-40);
 ctx.font=`24px ${FONT}`;ctx.fillStyle='#6b7280';ctx.textAlign='right';ctx.fillText('နမူနာအကြမ်း',1016,91);ctx.textAlign='left';ctx.fillStyle='#142033';ctx.font=`700 72px ${FONT}`;titleLines.forEach((line,i)=>textWithin(ctx,line,64,184+i*80,952));
 rect(64,imageTop,952,imageHeight,30,'#edf0f4');if(image){const scale=fit==='cover'?Math.max(952/image.width,imageHeight/image.height):Math.min(952/image.width,imageHeight/image.height);ctx.save();ctx.beginPath();ctx.roundRect(64,imageTop,952,imageHeight,30);ctx.clip();ctx.drawImage(image,64+(952-image.width*scale)/2,imageTop+(imageHeight-image.height*scale)/2,image.width*scale,image.height*scale);ctx.restore()}else{
  ctx.strokeStyle='#94a3b8';ctx.lineWidth=8;ctx.beginPath();ctx.roundRect(440,imageTop+145,200,175,14);ctx.moveTo(540,imageTop+145);ctx.lineTo(540,imageTop+320);ctx.moveTo(440,imageTop+205);ctx.lineTo(640,imageTop+205);ctx.moveTo(540,imageTop+145);ctx.bezierCurveTo(440,imageTop+30,440,imageTop+145,540,imageTop+145);ctx.bezierCurveTo(640,imageTop+30,640,imageTop+145,540,imageTop+145);ctx.stroke();ctx.fillStyle='#64748b';ctx.font=`600 36px ${FONT}`;ctx.textAlign='center';ctx.fillText('Gift Set Image',540,imageTop+392);ctx.textAlign='left';
 }
 ctx.fillStyle='#475569';ctx.font=`600 34px ${FONT}`;ctx.fillText('ပါဝင်ပစ္စည်းနှင့် အရေအတွက်',64,contentsY);ctx.font=`40px ${FONT}`;
 items.forEach((item,i)=>{const y=rowsY+i*50;ctx.fillStyle='#17212b';ctx.font=`40px ${FONT}`;textWithin(ctx,item.name,64,y,730);ctx.textAlign='right';ctx.fillStyle='#0b3c8a';ctx.font=`700 42px ${FONT}`;ctx.fillText('× '+item.quantity,1016,y);ctx.textAlign='left'});
 ctx.font=`600 34px ${FONT}`;ctx.fillStyle='#0b3c8a';const total=items.reduce((n,item)=>n+item.quantity,0);ctx.fillText(`စုစုပေါင်း ${total} ခု`,64,totalY);
 rect(64,priceY,952,154,26,'#082e74');ctx.fillStyle='#dbeafe';ctx.font=`30px ${FONT}`;ctx.fillText('နမူနာစျေးနှုန်း',96,priceY+43);ctx.fillStyle='#fff';ctx.font=`700 80px ${FONT}`;textWithin(ctx,price,96,priceY+125,885);
 return {imageTop,imageHeight,width:canvas.width,height:canvas.height,total,items:items.length};
}
