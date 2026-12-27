// Upload dimensions and display arrangements follow the supplied LitCommerce guide.
export const FACEBOOK_SIZE_GUIDE='https://litcommerce.com/blog/facebook-image-sizes/';
const square=[1080,1080],landscape=[1080,566],portrait=[1080,1350];
const photos=(n,size=square)=>Array.from({length:n},()=>[...size]);
export const FACEBOOK_LAYOUTS=[
 {id:'square',name:'Single square',sizes:photos(1),kind:'row'},
 {id:'landscape',name:'Single landscape',sizes:photos(1,landscape),kind:'row'},
 {id:'portrait',name:'Portrait post · 4:5',sizes:photos(1,portrait),kind:'row'},
 {id:'feed-ad-square',name:'Feed ad · Square',sizes:photos(1),kind:'row'},
 {id:'feed-ad-landscape',name:'Feed ad · Landscape',sizes:photos(1,landscape),kind:'row'},
 {id:'catalog',name:'Shop / Catalog · 1024',sizes:[[1024,1024]],kind:'row'},
 {id:'catalog-large',name:'Shop / Catalog · 1200',sizes:[[1200,1200]],kind:'row'},
 {id:'feed-ad',name:'Feed ad · 4:5',sizes:photos(1,portrait),kind:'row'},
 {id:'link',name:'Link preview',sizes:[[1200,628]],kind:'row'},
 {id:'event',name:'Event cover',sizes:[[1920,1005]],kind:'row'},
 {id:'story',name:'Story / Reel',sizes:[[1080,1920]],kind:'row'},
 {id:'two-square',name:'2 square images',sizes:photos(2),kind:'row'},
 {id:'two-vertical',name:'2 portrait images',sizes:photos(2,portrait),kind:'tall-pair'},
 {id:'two-horizontal',name:'2 landscape images',sizes:photos(2,landscape),kind:'column'},
 {id:'three-square',name:'3 square images',sizes:photos(3),kind:'square-three'},
 {id:'three-vertical',name:'3 portrait images',sizes:photos(3,portrait),kind:'lead-left'},
 {id:'three-horizontal',name:'3 landscape images',sizes:photos(3,landscape),kind:'lead-top'},
 {id:'four-square',name:'4 square images',sizes:photos(4),kind:'grid'},
 {id:'four-vertical',name:'4 portrait images',sizes:photos(4,portrait),kind:'lead-left'},
 {id:'four-horizontal',name:'4 landscape images',sizes:photos(4,landscape),kind:'lead-top'},
 ...[['square',square],['vertical',portrait],['horizontal',landscape]].flatMap(([orientation,size])=>[
  {id:`five-${orientation}`,name:`5 ${orientation==='vertical'?'portrait':orientation==='horizontal'?'landscape':'square'} images`,sizes:photos(5,size),kind:orientation==='horizontal'?'five-landscape':'five-grid',portrait:orientation==='vertical'},
  {id:`more-${orientation}`,name:`6+ ${orientation==='vertical'?'portrait':orientation==='horizontal'?'landscape':'square'} images`,sizes:photos(6,size),kind:orientation==='horizontal'?'five-landscape':'five-grid',portrait:orientation==='vertical',visibleCount:5},
 ]),
 {id:'page-cover',name:'Page Cover & Profile',sizes:[[820,312]],kind:'row'},
 {id:'group-cover',name:'Group cover',sizes:[[1640,856]],kind:'row'},
];
export function layoutRects(layout,width=1200){
 const n=Math.min(layout.visibleCount||layout.sizes.length,layout.sizes.length),gap=6;
 if(n===1){const height=Math.round(width*layout.sizes[0][1]/layout.sizes[0][0]);return{width,height,rects:[[0,0,width,height]]}}
 if(layout.kind==='five-grid'){
  const top=(width-gap)/2,bottom=(width-gap*2)/3,factor=layout.portrait?1.2:1,y=top*factor+gap;
  return{width,height:y+bottom*factor,rects:[[0,0,top,top*factor],[top+gap,0,top,top*factor],...Array.from({length:3},(_,i)=>[i*(bottom+gap),y,bottom,bottom*factor])]};
 }
 if(layout.kind==='five-landscape'){
  const height=width*.85,left=(width-gap)*.45,right=width-left-gap;
  return{width,height,rects:[...Array.from({length:2},(_,i)=>[0,i*(height+gap)/2,left,(height-gap)/2]),...Array.from({length:3},(_,i)=>[left+gap,i*(height+gap)/3,right,(height-gap*2)/3])]};
 }
 if(layout.kind==='lead-left'){
  const left=(width-gap)/2,right=width-left-gap,height=width*1.25;
  return{width,height,rects:[[0,0,left,height],...Array.from({length:n-1},(_,i)=>[left+gap,i*(height+gap)/(n-1),right,(height-gap*(n-2))/(n-1)])]};
 }
 if(layout.kind==='lead-top'||layout.kind==='square-three'){
  const lead=(width-gap)/2;
  const cell=(width-gap*(n-2))/(n-1),bottom=cell;
  return{width,height:lead+gap+bottom,rects:[[0,0,width,lead],...Array.from({length:n-1},(_,i)=>[i*(cell+gap),lead+gap,cell,bottom])]};
 }
 if(layout.kind==='grid'){const cell=(width-gap)/2;return{width,height:width,rects:[[0,0,cell,cell],[cell+gap,0,cell,cell],[0,cell+gap,cell,cell],[cell+gap,cell+gap,cell,cell]]}}
 if(layout.kind==='column'){const h=(width-gap)/n;return{width,height:width,rects:Array.from({length:n},(_,i)=>[0,i*(h+gap),width,h])}}
 const cell=(width-gap*(n-1))/n,height=layout.kind==='tall-pair'?cell*1.35:cell;
 return{width,height,rects:Array.from({length:n},(_,i)=>[i*(cell+gap),0,cell,height])};
}
export function drawMorePhotos(ctx,layout,geometry){
 const remaining=layout.sizes.length-geometry.rects.length;
 if(remaining<=0)return;
 const [x,y,w,h]=geometry.rects.at(-1);
 ctx.save();ctx.fillStyle='rgba(0,0,0,0.55)';ctx.fillRect(x,y,w,h);
 ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`600 ${Math.round(Math.min(w,h)*.3)}px Inter, sans-serif`;
 ctx.fillText(`+${remaining}`,x+w/2,y+h/2);ctx.restore();
}

// Align click targets with the art drawn into the full-post canvas, including long captions.
export function artworkHitRegions(layout,postHeight,artHeight,engagementHeight=210){
 const geometry=layoutRects(layout),artTop=postHeight-artHeight-engagementHeight;
 return geometry.rects.map(([x,y,w,h],index)=>({index,left:x/geometry.width*100,top:(artTop+y)/postHeight*100,width:w/geometry.width*100,height:h/postHeight*100}));
}
