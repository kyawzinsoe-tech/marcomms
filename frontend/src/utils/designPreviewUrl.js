export function designPreviewUrl(value){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password)return '';let m;
 if(u.hostname==='docs.google.com'&&(m=u.pathname.match(/^\/presentation\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/)))return `https://docs.google.com/presentation/d/${m[1]}/embed?start=false&loop=false`;
 if(u.hostname==='drive.google.com'){const id=u.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)(?:\/|$)/)?.[1]||u.searchParams.get('id');if(id&&/^[a-zA-Z0-9_-]+$/.test(id)){const out=new URL(`https://drive.google.com/file/d/${id}/preview`);if(u.searchParams.get('resourcekey'))out.searchParams.set('resourcekey',u.searchParams.get('resourcekey'));return out.toString();}}
 }catch{}return '';
}
