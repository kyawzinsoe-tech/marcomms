import {wrapMockupText} from '../utils/mockupText';
export const FACEBOOK_FONT='Inter,"Noto Sans Myanmar",Arial,sans-serif';
export async function loadFacebookFonts(){await Promise.all(['400 40px Inter','600 42px Inter','700 44px Inter','400 44px \"Noto Sans Myanmar\"','700 44px \"Noto Sans Myanmar\"'].map(font=>document.fonts.load(font)))}
export const POST_REACTIONS=[['like','👍','Like'],['love','❤️','Love'],['care','🥰','Care'],['haha','😂','Haha'],['wow','😮','Wow'],['sad','😢','Sad'],['angry','😡','Angry']];
export const DEFAULT_FACEBOOK_ENGAGEMENT={likes:'97',comments:'32',shares:'2',reactions:['like','love'],commentName:'KBZ Bank',commentText:'ဤစာသားသည် နမူနာမှတ်ချက်ဖြစ်ပါသည်။\nသင့်ဒီဇိုင်းအတွက် စာသားကို\nဒီနေရာတွင် ပြင်ဆင်နိုင်ပါသည်။\nအချက်အလက်များကို ဖြည့်စွက်ပါ။',commentTime:'3h',commentPlaceholder:'Comment as KBZ Bank…',likeLabel:'Like',replyLabel:'Reply'};
export const ENGAGEMENT_ACTIONS=[{kind:'like',field:'likes',iconX:55,countX:140},{kind:'comment',field:'comments',iconX:270,countX:355},{kind:'share',field:'shares',iconX:485,countX:570}];
export const REACTION_GROUP={right:1130,spacing:58,radius:28,centerY:62};
export function engagementLayout(ctx,profile={}){
 const p={...DEFAULT_FACEBOOK_ENGAGEMENT,...profile};ctx.font=`44px ${FACEBOOK_FONT}`;
 const lines=wrapMockupText(p.commentText,t=>ctx.measureText(t).width,830),bubbleTop=235,bubbleHeight=200+Math.max(0,lines.length-1)*62,replyY=bubbleTop+bubbleHeight+49,composerTop=bubbleTop+bubbleHeight+94,height=composerTop+140;
 return {lines,bubbleTop,bubbleHeight,replyY,composerTop,height,fields:[...ENGAGEMENT_ACTIONS.map(({field,countX},i)=>[field,['Reaction count','Comment count','Share count'][i],countX-5,27,105,68]),['commentName','Comment author',195,294,700,66],['commentText','Comment text',195,355,830,Math.max(80,lines.length*62+20)],['commentTime','Comment time',195,replyY-40,80,60],['likeLabel','Comment Like label',290,replyY-40,110,60],['replyLabel','Comment Reply label',420,replyY-40,130,60],['commentPlaceholder','Comment placeholder',195,composerTop+18,450,76]]};
}
function rounded(ctx,x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
// Shared vector outlines, in identical 54-unit boxes, for every Facebook mockup/export.
function icon(ctx,kind,x,y,size=58,filled=false){
 ctx.save();ctx.translate(x,y);ctx.scale(size/54,size/54);ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
 if(kind==='like'){
  ctx.moveTo(13,49);ctx.lineTo(6,49);ctx.quadraticCurveTo(3,49,3,46);ctx.lineTo(3,25);ctx.quadraticCurveTo(3,22,6,22);ctx.lineTo(13,22);ctx.closePath();
  ctx.moveTo(17,23);ctx.bezierCurveTo(23,17,26,11,26,6);ctx.bezierCurveTo(26,0,33,1,34,8);ctx.lineTo(33,21);ctx.lineTo(45,21);ctx.bezierCurveTo(51,21,53,25,51,30);ctx.lineTo(47,46);ctx.quadraticCurveTo(46,51,41,51);ctx.lineTo(23,51);ctx.quadraticCurveTo(17,51,17,46);ctx.closePath();
 }else if(kind==='comment'){
  ctx.moveTo(27,3);ctx.bezierCurveTo(13,3,3,13,3,27);ctx.bezierCurveTo(3,41,13,51,27,51);ctx.quadraticCurveTo(34,51,40,47);ctx.lineTo(51,51);ctx.lineTo(48,39);ctx.quadraticCurveTo(52,34,52,27);ctx.bezierCurveTo(52,13,41,3,27,3);ctx.closePath();
 }else{
  ctx.moveTo(4,47);ctx.bezierCurveTo(8,26,19,18,33,18);ctx.lineTo(33,4);ctx.lineTo(52,25);ctx.lineTo(33,45);ctx.lineTo(33,31);ctx.bezierCurveTo(20,31,12,37,4,47);ctx.closePath();
 }
 if(filled)ctx.fill();ctx.stroke();ctx.restore();
}
function reaction(ctx,key,x,y){
 ctx.fillStyle=key==='like'?'#0896ff':key==='love'?'#ff426b':'#ffcc43';ctx.beginPath();ctx.arc(x,y,REACTION_GROUP.radius,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.fillStyle='#fff';
 if(key==='like'){icon(ctx,'like',x-17,y-17,34,true)}
 else if(key==='love'){ctx.beginPath();ctx.moveTo(x,y+14);ctx.bezierCurveTo(x-28,y-5,x-13,y-24,x,y-11);ctx.bezierCurveTo(x+13,y-24,x+28,y-5,x,y+14);ctx.fill()}
 else{ctx.font='36px sans-serif';ctx.textAlign='center';ctx.fillText(POST_REACTIONS.find(r=>r[0]===key)?.[1]||'😮',x,y+12);ctx.textAlign='left'}
}
function avatar(ctx,logo,x,y,r){ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();ctx.fillStyle='#050505';ctx.fillRect(x-r,y-r,r*2,r*2);if(logo){const scale=Math.max(r*2/logo.width,r*2/logo.height);ctx.drawImage(logo,x-logo.width*scale/2,y-logo.height*scale/2,logo.width*scale,logo.height*scale)}ctx.restore()}
function composerIcon(ctx,kind,x,y){ctx.save();ctx.translate(x,y);ctx.strokeStyle='#69727d';ctx.fillStyle='#69727d';ctx.lineWidth=3.5;ctx.lineCap='round';ctx.beginPath();if(kind==='camera'){ctx.roundRect(-24,-17,48,35,7);ctx.moveTo(-12,-17);ctx.lineTo(-6,-24);ctx.lineTo(10,-24);ctx.lineTo(15,-17);ctx.moveTo(13,0);ctx.arc(0,0,13,0,Math.PI*2)}else if(kind==='gif'){ctx.roundRect(-23,-23,46,46,9);ctx.stroke();ctx.font=`20px ${FACEBOOK_FONT}`;ctx.fillText('GIF',-18,7);ctx.restore();return}else if(kind==='sticker'){ctx.roundRect(-22,-22,44,44,9);ctx.moveTo(22,5);ctx.lineTo(5,5);ctx.lineTo(5,22);ctx.moveTo(-10,-7);ctx.lineTo(-9,-7);ctx.moveTo(5,-7);ctx.lineTo(6,-7);ctx.moveTo(-10,4);ctx.quadraticCurveTo(-2,14,4,7)}else{ctx.arc(0,0,23,0,Math.PI*2);ctx.moveTo(-9,-6);ctx.arc(-9,-6,1.5,0,Math.PI*2);ctx.moveTo(10,-6);ctx.arc(9,-6,1.5,0,Math.PI*2);ctx.moveTo(-12,7);ctx.quadraticCurveTo(0,20,12,7);if(kind==='avatar'){ctx.moveTo(-25,-9);ctx.lineTo(25,-9);ctx.moveTo(-18,-13);ctx.lineTo(-18,0);ctx.lineTo(-4,0);ctx.lineTo(-4,-13);ctx.moveTo(4,-13);ctx.lineTo(4,0);ctx.lineTo(18,0);ctx.lineTo(18,-13)}}ctx.stroke();ctx.restore()}
export function drawFacebookEngagement(ctx,y,profile={},layout=engagementLayout(ctx,profile)){
 const p={...DEFAULT_FACEBOOK_ENGAGEMENT,...profile};ctx.save();ctx.translate(0,y);ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,layout.height);ctx.strokeStyle='#dde1e6';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,1);ctx.lineTo(1200,1);ctx.stroke();ctx.strokeStyle='#656c75';
 for(const {kind,field,iconX,countX} of ENGAGEMENT_ACTIONS){icon(ctx,kind,iconX,34);ctx.fillStyle='#65676b';ctx.font=`600 40px ${FACEBOOK_FONT}`;ctx.fillText(String(p[field]),countX,80)}
 const reactions=POST_REACTIONS.filter(row=>(p.reactions||[]).includes(row[0]));reactions.forEach((row,i)=>reaction(ctx,row[0],REACTION_GROUP.right-(reactions.length-1-i)*REACTION_GROUP.spacing,REACTION_GROUP.centerY));
 ctx.fillStyle='#65676b';ctx.font=`600 44px ${FACEBOOK_FONT}`;ctx.fillText('View more comments',50,190);
 avatar(ctx,p.logo,87,layout.bubbleTop+53,48);rounded(ctx,160,layout.bubbleTop,910,layout.bubbleHeight,57,'#f0f2f5');
 ctx.strokeStyle='#69717b';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(202,282);ctx.lineTo(228,255);ctx.lineTo(237,265);ctx.lineTo(211,292);ctx.closePath();ctx.stroke();ctx.fillStyle='#65676b';ctx.font=`600 30px ${FACEBOOK_FONT}`;ctx.fillText('Author',248,285);
 ctx.fillStyle='#101214';ctx.font=`600 42px ${FACEBOOK_FONT}`;const name=p.commentName||'KBZ Bank';ctx.save();ctx.beginPath();ctx.rect(195,296,735,64);ctx.clip();ctx.fillText(name,195,345);ctx.restore();const badgeX=Math.min(195+ctx.measureText(name).width+31,975);ctx.fillStyle='#0866ff';ctx.beginPath();ctx.arc(badgeX,331,17,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(badgeX-8,331);ctx.lineTo(badgeX-2,338);ctx.lineTo(badgeX+9,324);ctx.stroke();
 ctx.fillStyle='#101214';ctx.font=`44px ${FACEBOOK_FONT}`;layout.lines.forEach((line,i)=>ctx.fillText(line,195,402+i*62));ctx.fillStyle='#65676b';ctx.font=`32px ${FACEBOOK_FONT}`;ctx.fillText('•••',1100,layout.bubbleTop+layout.bubbleHeight/2+12);
 ctx.font=`600 34px ${FACEBOOK_FONT}`;ctx.fillText(p.commentTime||'3h',195,layout.replyY);ctx.fillText(p.likeLabel||'Like',290,layout.replyY);ctx.fillText(p.replyLabel||'Reply',420,layout.replyY);
 avatar(ctx,p.logo,87,layout.composerTop+55,46);ctx.fillStyle='#e4e7eb';ctx.beginPath();ctx.arc(115,layout.composerTop+88,18,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#222';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(106,layout.composerTop+84);ctx.lineTo(115,layout.composerTop+92);ctx.lineTo(125,layout.composerTop+83);ctx.stroke();
 rounded(ctx,160,layout.composerTop,1000,110,55,'#f0f2f5');ctx.fillStyle='#737980';ctx.font=`42px ${FACEBOOK_FONT}`;let placeholder=p.commentPlaceholder||'Comment as KBZ Bank…';while(ctx.measureText(placeholder).width>470&&placeholder.length>1)placeholder=placeholder.slice(0,-2)+'…';ctx.fillText(placeholder,195,layout.composerTop+71);
 ['avatar','smile','camera','gif','sticker'].forEach((kind,i)=>composerIcon(ctx,kind,730+i*92,layout.composerTop+55));ctx.restore();return layout;
}
