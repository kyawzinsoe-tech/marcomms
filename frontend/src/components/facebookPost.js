import {wrapMockupText} from '../utils/mockupText';
import {FACEBOOK_FONT,engagementLayout,drawFacebookEngagement} from './facebookEngagement';
export {POST_REACTIONS,DEFAULT_FACEBOOK_ENGAGEMENT} from './facebookEngagement';
export function renderFacebookPost(target,art,profile){
 const {logo,name,date,caption}=profile,font=FACEBOOK_FONT,ctx=target.getContext('2d');ctx.font=`40px ${font}`;
 const lines=wrapMockupText(caption,t=>ctx.measureText(t).width,1120),captionHeight=caption?lines.length*64+32:0,artTop=190+captionHeight,engagementTop=artTop+art.height,engagement=engagementLayout(ctx,profile);
 target.width=1200;target.height=engagementTop+engagement.height;ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,target.height);
 ctx.save();ctx.beginPath();ctx.arc(88,87,58,0,Math.PI*2);ctx.clip();ctx.fillStyle='#0756a8';ctx.fillRect(30,29,116,116);if(logo){const scale=Math.max(116/logo.width,116/logo.height);ctx.drawImage(logo,88-logo.width*scale/2,87-logo.height*scale/2,logo.width*scale,logo.height*scale)}else{ctx.fillStyle='#fff';ctx.font='bold 30px Arial';ctx.fillText('KBZ',52,98)}ctx.restore();
 ctx.fillStyle='#17212b';ctx.font=`700 44px ${font}`;ctx.fillText(name||'Page name',180,78,900);ctx.fillStyle='#657080';ctx.font=`30px ${font}`;ctx.fillText(date||'Public',180,130,900);ctx.fillText('•••',1090,78);ctx.fillStyle='#17212b';ctx.font=`40px ${font}`;if(caption)lines.forEach((line,i)=>ctx.fillText(line,40,220+i*64));ctx.drawImage(art,0,artTop);
 // Rasterize the shared footer at the origin so different post heights cannot alter icon antialiasing.
 const footer=document.createElement('canvas');footer.width=1200;footer.height=engagement.height;drawFacebookEngagement(footer.getContext('2d'),0,profile,engagement);ctx.drawImage(footer,0,engagementTop);
 return {height:target.height,artHeight:art.height,artTop,engagementTop,engagementHeight:engagement.height,engagement};
}
