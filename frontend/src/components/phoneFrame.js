// Use the supplied phone silhouette consistently, exporting at 1536 px wide.
let framePromise;
export async function frameScreen(source,sx=0,sy=0,sw=source.width,sh=source.height){
 framePromise ||= (async()=>{const image=new Image();image.src='/images/mockups/shared-phone.png';await image.decode();return image})();
 const frame=await framePromise,c=document.createElement('canvas');c.width=1536;c.height=Math.round(1536*305/148);const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.fillStyle='#f0f4f8';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(frame,102,23,148,305,0,0,c.width,c.height);ctx.strokeStyle='#151719';ctx.lineWidth=48;ctx.beginPath();ctx.roundRect(28,28,c.width-56,c.height-56,285);ctx.stroke();const inset=58;ctx.save();ctx.beginPath();ctx.roundRect(inset,inset,c.width-inset*2,c.height-inset*2,260);ctx.clip();ctx.fillStyle='#fff';ctx.fillRect(inset,inset,c.width-inset*2,c.height-inset*2);ctx.drawImage(source,sx,sy,sw,sh,inset,inset,c.width-inset*2,c.height-inset*2);ctx.restore();return c;
}
