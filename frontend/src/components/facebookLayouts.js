const square=[900,900];
export const FACEBOOK_LAYOUTS=[
 {id:'square',name:'Single square',sizes:[square],kind:'row'},
 {id:'landscape',name:'Single landscape',sizes:[[1200,900]],kind:'row'},
 {id:'portrait',name:'Portrait post · 4:5',sizes:[[1200,1500]],kind:'row'},
 {id:'feed-ad',name:'Feed ad · 4:5',sizes:[[1440,1800]],kind:'row'},
 {id:'link',name:'Link preview',sizes:[[1200,630]],kind:'row'},
 {id:'event',name:'Event cover',sizes:[[1200,628]],kind:'row'},
 {id:'story',name:'Story',sizes:[[1080,1920]],kind:'row'},
 {id:'two-square',name:'2 square images',sizes:[square,square],kind:'row'},
 {id:'two-vertical',name:'2 vertical images',sizes:[[448,900],[448,900]],kind:'row'},
 {id:'two-horizontal',name:'2 horizontal images',sizes:[[900,452],[900,452]],kind:'column'},
 {id:'three-square',name:'3 square images',sizes:[square,square,square],kind:'row'},
 {id:'three-vertical',name:'1 vertical + 2 squares',sizes:[[448,900],square,square],kind:'lead-left'},
 {id:'three-horizontal',name:'1 horizontal + 2 squares',sizes:[[900,452],square,square],kind:'lead-top'},
 {id:'four-square',name:'4 square images',sizes:[square,square,square,square],kind:'grid'},
 {id:'four-vertical',name:'1 vertical + 3 squares',sizes:[[598,900],square,square,square],kind:'lead-left'},
 {id:'four-horizontal',name:'1 horizontal + 3 squares',sizes:[[900,603],square,square,square],kind:'lead-top'},
 {id:'page-cover',name:'Page cover · upload',sizes:[[851,315]],kind:'row'},
 {id:'group-cover',name:'Group cover',sizes:[[1640,856]],kind:'row'},
 {id:'page-desktop',name:'Page cover · desktop display reference',sizes:[[940,348]],kind:'row'},
 {id:'page-mobile',name:'Page cover · mobile display reference',sizes:[[620,348]],kind:'row'},
 {id:'group-mobile',name:'Group cover · mobile display reference',sizes:[[655,348]],kind:'row'},
];
export function layoutRects(layout,width=1200){const n=layout.sizes.length,gap=6;if(n===1)return {width,height:Math.round(width*layout.sizes[0][1]/layout.sizes[0][0]),rects:[[0,0,width,Math.round(width*layout.sizes[0][1]/layout.sizes[0][0])]]};
 if(layout.kind==='lead-left'){const lead=width*.5,h=width;return{width,height:h,rects:[[0,0,lead-gap/2,h],...Array.from({length:n-1},(_,i)=>[lead+gap/2,i*(h+gap)/(n-1),lead-gap/2,(h-gap*(n-2))/(n-1)])]}}
 if(layout.kind==='lead-top'){const lead=width*layout.sizes[0][1]/layout.sizes[0][0],cell=(width-gap*(n-2))/(n-1);return{width,height:lead+gap+cell,rects:[[0,0,width,lead],...Array.from({length:n-1},(_,i)=>[i*(cell+gap),lead+gap,cell,cell])]}}
 if(layout.kind==='grid'){const cell=(width-gap)/2;return{width,height:width,rects:[[0,0,cell,cell],[cell+gap,0,cell,cell],[0,cell+gap,cell,cell],[cell+gap,cell+gap,cell,cell]]}}
 if(layout.kind==='column'){const h=(width-gap)/n;return{width,height:width,rects:Array.from({length:n},(_,i)=>[0,i*(h+gap),width,h])}}
 const cell=(width-gap*(n-1))/n,h=cell*layout.sizes[0][1]/layout.sizes[0][0];return{width,height:h,rects:Array.from({length:n},(_,i)=>[i*(cell+gap),0,cell,h])};}
