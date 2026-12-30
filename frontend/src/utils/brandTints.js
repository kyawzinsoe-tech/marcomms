export const TINT_LEVELS=[100,80,60,40,20];
export function tintHex(hex,percent){
 if(!/^#[0-9a-f]{6}$/i.test(hex)||!Number.isFinite(percent)||percent<0||percent>100)return null;
 return '#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*percent/100+255*(1-percent/100)).toString(16).padStart(2,'0')).join('').toUpperCase();
}
export function colourText(hex){
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 const luminance=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
 return (luminance+.05)/.05>=1.05/(luminance+.05)?'#000000':'#ffffff';
}
