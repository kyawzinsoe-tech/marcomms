// Resolution-independent bezel. Source screens retain their original aspect ratio.
export const PHONE_WIDTH=1536;
export const PHONE_HEIGHT=Math.round(PHONE_WIDTH*305/148);
export const PHONE_INSET=48;
const cssScale=390/PHONE_WIDTH;
export const PHONE_SHELL_STYLE={
 '--mockup-phone-width':'390px',
 '--mockup-phone-ratio':`${PHONE_WIDTH} / ${PHONE_HEIGHT}`,
 '--mockup-phone-border':`${8*cssScale}px`,
 '--mockup-phone-padding':`${40*cssScale}px`,
 '--mockup-phone-radius':`${184*cssScale}px`,
 '--mockup-screen-radius':`${144*cssScale}px`
};
export function screenPlacement(sw,sh,options={}){
 const width=PHONE_WIDTH-PHONE_INSET*2,height=PHONE_HEIGHT-PHONE_INSET*2;
 const scale=(options.fillScreen?Math.max:Math.min)(width/sw,height/sh);
 return {width:sw*scale,height:sh*scale,x:PHONE_INSET+(width-sw*scale)/2,y:PHONE_INSET+(options.alignTop?0:(height-sh*scale)/2)};
}
export function fitScreen(sw,sh,dw,dh){const scale=Math.min(dw/sw,dh/sh);return {width:sw*scale,height:sh*scale,x:(dw-sw*scale)/2,y:(dh-sh*scale)/2};}
export async function frameScreen(source,sx=0,sy=0,sw=source.width,sh=source.height,options={}){
 const c=document.createElement('canvas');c.width=PHONE_WIDTH;c.height=PHONE_HEIGHT;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.clearRect(0,0,c.width,c.height);
 const rounded=(inset,radius,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(inset,inset,c.width-inset*2,c.height-inset*2,radius);ctx.fill()};
 rounded(0,184,'#8b9095');rounded(8,176,'#d5d8da');rounded(16,168,'#111315');
 const inset=PHONE_INSET,dw=c.width-inset*2,dh=c.height-inset*2;ctx.save();ctx.beginPath();ctx.roundRect(inset,inset,dw,dh,144);ctx.clip();ctx.fillStyle=options.background||'#fff';ctx.fillRect(inset,inset,dw,dh);const p=screenPlacement(sw,sh,options);ctx.drawImage(source,sx,sy,sw,sh,p.x,p.y,p.width,p.height);ctx.restore();return c;
}

// Capture the visible scroll area with the same fixed header and menu as the DOM preview.
export async function captureFacebookPhone(source,viewport,header,footer){
 const width=1200,viewHeight=Math.round(viewport.clientHeight/viewport.clientWidth*width),headerHeight=header.height/header.width*width,footerHeight=footer.height/footer.width*width;
 const screen=document.createElement('canvas');screen.width=width;screen.height=Math.round(viewHeight+headerHeight+footerHeight);const ctx=screen.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,width,screen.height);ctx.drawImage(header,0,0,width,headerHeight);
 ctx.save();ctx.beginPath();ctx.rect(0,headerHeight,width,viewHeight);ctx.clip();ctx.drawImage(source,0,headerHeight-viewport.scrollTop/viewport.clientWidth*width,width,source.height/source.width*width);ctx.restore();ctx.drawImage(footer,0,headerHeight+viewHeight,width,footerHeight);return frameScreen(screen);
}

// PNG keeps transparent corners; JPEG uses a consistent white matte.
export function preparePhoneExport(source,format){
 if(format!=='jpeg')return source;
 const output=document.createElement('canvas');output.width=source.width;output.height=source.height;
 const ctx=output.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,output.width,output.height);ctx.drawImage(source,0,0);return output;
}
