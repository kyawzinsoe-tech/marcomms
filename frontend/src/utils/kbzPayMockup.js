const OFFER_PREVIEW={y:1038,w:270,h:270*240/456};
export const KBZPAY_SLOTS=[{id:'main',name:'Main banner',width:1010,height:300,x:34,y:742,w:656,h:195},{id:'offer1',name:'Hot Offer 1',width:456,height:240,x:46,...OFFER_PREVIEW},{id:'offer2',name:'Hot Offer 2',width:456,height:240,x:354,...OFFER_PREVIEW}];
export function imagePlacement(iw,ih,width,height,fit){const scale=fit==='contain'?Math.min(width/iw,height/ih):Math.max(width/iw,height/ih);return{x:(width-iw*scale)/2,y:(height-ih*scale)/2,width:iw*scale,height:ih*scale};}
