// Resolution-independent bezel. Source screens retain their original aspect ratio.
export const PHONE_WIDTH=1536;
export const PHONE_HEIGHT=Math.round(PHONE_WIDTH*305/148);
export function fitScreen(sw,sh,dw,dh){const scale=Math.min(dw/sw,dh/sh);return {width:sw*scale,height:sh*scale,x:(dw-sw*scale)/2,y:(dh-sh*scale)/2};}
export async function frameScreen(source,sx=0,sy=0,sw=source.width,sh=source.height,options={}){
 const c=document.createElement('canvas');c.width=PHONE_WIDTH;c.height=options.screenRatio?Math.round((PHONE_WIDTH-96)/options.screenRatio+96):PHONE_HEIGHT;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.fillStyle='#f0f4f8';ctx.fillRect(0,0,c.width,c.height);
 const rounded=(inset,radius,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(inset,inset,c.width-inset*2,c.height-inset*2,radius);ctx.fill()};
 rounded(8,184,'#8b9095');rounded(15,177,'#d5d8da');rounded(24,168,'#111315');
 const inset=48,dw=c.width-inset*2,dh=c.height-inset*2;ctx.save();ctx.beginPath();ctx.roundRect(inset,inset,dw,dh,144);ctx.clip();ctx.fillStyle=options.background||'#fff';ctx.fillRect(inset,inset,dw,dh);const p=fitScreen(sw,sh,dw,dh);if(options.fillScreen){const scale=Math.max(dw/sw,dh/sh);p.width=sw*scale;p.height=sh*scale;p.x=(dw-p.width)/2;p.y=(dh-p.height)/2;}ctx.drawImage(source,sx,sy,sw,sh,inset+p.x,inset+(options.alignTop?0:p.y),p.width,p.height);ctx.restore();return c;
}

// Capture the visible scroll area with the same fixed header and menu as the DOM preview.
export async function captureFacebookPhone(source,viewport,header,footer){
 const width=1200,viewHeight=Math.round(viewport.clientHeight/viewport.clientWidth*width),headerHeight=header.height/header.width*width,footerHeight=footer.height/footer.width*width;
 const screen=document.createElement('canvas');screen.width=width;screen.height=Math.round(viewHeight+headerHeight+footerHeight);const ctx=screen.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,width,screen.height);ctx.drawImage(header,0,0,width,headerHeight);
 ctx.save();ctx.beginPath();ctx.rect(0,headerHeight,width,viewHeight);ctx.clip();ctx.drawImage(source,0,headerHeight-viewport.scrollTop/viewport.clientWidth*width,width,source.height/source.width*width);ctx.restore();ctx.drawImage(footer,0,headerHeight+viewHeight,width,footerHeight);return frameScreen(screen);
}
