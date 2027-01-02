import {animateMockup} from './mockupMotion';
import {FacebookPageCover} from './FacebookPageCover';
import {InlinePostEditor} from './InlinePostEditor';
import {renderFacebookPost,DEFAULT_FACEBOOK_ENGAGEMENT} from './facebookPost';
import {DesignImageInput} from './DesignImageInput';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {FACEBOOK_LAYOUTS,layoutRects,drawMorePhotos,FACEBOOK_SIZE_GUIDE,artworkHitRegions} from './facebookLayouts';

import {imagePlacement} from '../utils/kbzPayMockup';
import {loadFacebookFonts} from './facebookEngagement';
import {preparePhoneExport,frameScreen,captureFacebookPhone} from './phoneFrame';
import {drawSocialChrome} from './socialChrome';
import './MockupStudio.css';
function saveCanvas(canvas,name,format,onError){preparePhoneExport(canvas,format).toBlob(blob=>{if(!blob){onError('Unable to export. Try PNG.');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`${name}.${format==='jpeg'?'jpg':'png'}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},`image/${format}`,0.95)}
async function readArtwork(file){if(!['image/png','image/jpeg'].includes(file.type)||file.size>31457280)throw Error('Choose a JPEG or PNG up to 30 MB.');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();if(img.width*img.height>40000000)throw Error('Use an image under 40 megapixels.');return img}finally{URL.revokeObjectURL(url)}}
function paint(ctx,img,x,y,w,h,fit){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle=img?'#fff':'#e5e7eb';ctx.fillRect(x,y,w,h);if(img){const p=imagePlacement(img.width,img.height,w,h,fit);ctx.drawImage(img,x+p.x,y+p.y,p.width,p.height)}else{ctx.fillStyle='#4b5563';ctx.font=`600 ${Math.max(16,Math.min(w/12,36))}px sans-serif`;ctx.textAlign='center';ctx.fillText('Mockup Here!',x+w/2,y+h/2);ctx.textAlign='left'}ctx.restore()}
export function FacebookImageSizes(){
 const [postGeometry,setPostGeometry]=useState({height:1600,artHeight:1200});
 const [profile,setProfile]=useState({logo:null,name:'KBZ Bank',date:'Just now · Public',caption:'Your campaign message',...DEFAULT_FACEBOOK_ENGAGEMENT});
 const [postReady,setPostReady]=useState(false),[photoCount,setPhotoCount]=useState(6),[id,setId]=useState('four-square'),[images,setImages]=useState({}),[fit,setFit]=useState('contain'),[format,setFormat]=useState('png'),[error,setError]=useState(''),[selectedPhoto,setSelectedPhoto]=useState(0),[adding,setAdding]=useState(false);
 const postCanvas=useRef(null),viewport=useRef(null),header=useRef(null),footer=useRef(null),canvas=useRef(null),inlineFile=useRef(null),inlineTarget=useRef(0);
 const baseLayout=FACEBOOK_LAYOUTS.find(row=>row.id===id);
 const layout=React.useMemo(()=>baseLayout.visibleCount?{...baseLayout,sizes:Array.from({length:photoCount},()=>baseLayout.sizes[0])}:baseLayout,[baseLayout,photoCount]);
 const selected=Math.min(selectedPhoto,layout.sizes.length-1),key=i=>`${id}-${i}`,updateProfile=(field,value)=>setProfile(current=>({...current,[field]:value}));
 const added=layout.sizes.filter((_,i)=>images[key(i)]).length;
 const chooseLayout=value=>{setId(value);setSelectedPhoto(0);setError('')};
 useEffect(()=>{drawSocialChrome(header.current,'header');drawSocialChrome(footer.current,'footer')},[]);
 useEffect(()=>{let cancelled=false;setPostReady(false);(async()=>{try{
  await loadFacebookFonts();if(cancelled)return;
  const c=canvas.current,geo=layoutRects(layout);c.width=geo.width;c.height=geo.height;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  geo.rects.forEach(([x,y,w,h],i)=>paint(ctx,images[`${id}-${i}`],x,y,w,h,fit));drawMorePhotos(ctx,layout,geo);const geometry=renderFacebookPost(postCanvas.current,c,profile);
  setPostGeometry(geometry);setPostReady(true);
 }catch{if(!cancelled)setError('Unable to render Facebook post.')}})();return()=>{cancelled=true}},[id,images,fit,layout,profile]);
 const addLogo=async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;try{updateProfile('logo',await readArtwork(file))}catch(err){setError(err.message)}};
 const upload=async(event,index)=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;setError('');try{const img=await readArtwork(file);setImages(current=>({...current,[key(index)]:img}))}catch(err){setError(err.message)}};
 const uploadMany=async event=>{
  const files=Array.from(event.target.files||[]);event.target.value='';if(!files.length)return;setError('');
  if(files.length>layout.sizes.length){setError(`Choose up to ${layout.sizes.length} images for this layout.`);return}
  setAdding(true);try{const next={};for(let i=0;i<files.length;i++)next[key(i)]=await readArtwork(files[i]);setImages(current=>({...current,...next}));setSelectedPhoto(0)}catch(err){setError(err.message)}finally{setAdding(false)}
 };
 const pickPhoto=index=>{inlineTarget.current=index;setSelectedPhoto(index);inlineFile.current.click()};
 const downloadPhone=async()=>{try{const view=viewport.current,c=document.createElement('canvas'),w=1200,h=Math.round(view.clientHeight/view.clientWidth*w);c.width=w;c.height=h+420;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,c.height);ctx.drawImage(header.current,0,0,w,220);ctx.save();ctx.beginPath();ctx.rect(0,220,w,h);ctx.clip();const sy=view.scrollTop/view.clientWidth*w;ctx.drawImage(postCanvas.current,0,220-sy);ctx.restore();ctx.drawImage(footer.current,0,220+h,w,200);saveCanvas(await frameScreen(c),`facebook-${id}-mobile-mockup`,format,setError)}catch{setError('Unable to export phone preview.')}};
 const download=index=>{const [w,h]=layout.sizes[index],c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),images[key(index)],0,0,w,h,fit);saveCanvas(c,`facebook-${id}-${index+1}-${w}x${h}`,format,setError)};
 return <section className="mockup-studio"><header><div><h2>Facebook Image Sizes</h2><p>Click an image in the phone to add a design, or add multiple designs at once.</p></div></header>
  <nav className="facebook-layout-tabs" aria-label="Facebook image layouts">{FACEBOOK_LAYOUTS.map(row=><button type="button" key={row.id} className={`btn ${id===row.id?'btn-primary':'btn-outline'}`} aria-pressed={id===row.id} onClick={()=>chooseLayout(row.id)}>{row.name}</button>)}</nav>
  <div hidden={!id.startsWith('page-')}><FacebookPageCover/></div>
  <div hidden={id.startsWith('page-')}><div className="mockup-layout">
   <aside className="mockup-controls facebook-compact-controls" aria-label="Facebook image tools">
    <div className="facebook-quick-add">
     <DesignImageInput aria-label="Add multiple images" accept="image/png,image/jpeg" multiple disabled={adding} buttonText={adding?'Adding designs…':'Add images/designs'} onChange={uploadMany}/>
     <p aria-live="polite">{added} / {layout.sizes.length} designs added</p>
     <div className="facebook-photo-slots" role="group" aria-label="Choose image to edit">{layout.sizes.map((_,i)=><button type="button" key={key(i)} className={selected===i?'is-selected':''} aria-label={`Select image ${i+1}`} aria-pressed={selected===i} title={`Image ${i+1}${i>=5&&baseLayout.visibleCount?' · hidden from grid':''}`} onClick={()=>setSelectedPhoto(i)}><span>{i+1}</span>{images[key(i)]&&<span className="facebook-slot-added" aria-label="Added">✓</span>}</button>)}</div>
     <label>Image {selected+1} · {layout.sizes[selected].join(' × ')} px<DesignImageInput key={key(selected)} aria-label={`Replace image ${selected+1}`} buttonText={images[key(selected)]?'Replace design':'Add image/design'} accept="image/png,image/jpeg" onChange={event=>upload(event,selected)}/></label>
     <p>Click any image in the phone to replace it.</p>
    </div>
    <div className="facebook-export-actions">
     <label>Download format<select value={format} onChange={e=>setFormat(e.target.value)}><option value="png">PNG</option><option value="jpeg">JPEG</option></select></label>
     <button type="button" className="btn btn-primary" disabled={!postReady||adding} onClick={downloadPhone}>Download Facebook Mobile Mockup</button>
     <button type="button" className="btn btn-outline" disabled={!postReady||adding} onClick={()=>saveCanvas(postCanvas.current,`facebook-${id}-full-post`,format,setError)}>Download full post · profile, text &amp; reactions</button>
     <details><summary>More downloads</summary><button type="button" className="btn btn-outline" disabled={!images[key(selected)]} onClick={()=>download(selected)}>Download image {selected+1} · {layout.sizes[selected].join(' × ')}</button><button type="button" className="btn btn-outline" disabled={added!==layout.sizes.length||adding} onClick={()=>saveCanvas(canvas.current,`facebook-${id}-layout-preview`,format,setError)}>Download layout preview</button></details>
    </div>
    <details className="facebook-options"><summary>Layout &amp; fitting</summary>
     {baseLayout.visibleCount&&<label>Total photos<input type="number" min="6" max="20" value={photoCount} onChange={event=>{const n=Number(event.target.value);if(Number.isInteger(n)&&n>=6&&n<=20)setPhotoCount(n)}}/><span>The first five photos appear in the grid; the last tile shows +{photoCount-5}.</span></label>}
     <label>Image fitting<select value={fit} onChange={e=>setFit(e.target.value)}><option value="contain">Show entire artwork · white padding</option><option value="cover">Fill frame · centre crop</option></select></label>
     <p>Click the profile picture, text or reactions in the phone to edit. <a href={FACEBOOK_SIZE_GUIDE} target="_blank" rel="noreferrer">Size guide</a></p>
    </details>
    {error&&<p role="alert">{error}</p>}
   </aside>
   <input ref={inlineFile} type="file" accept="image/png,image/jpeg" hidden aria-label="Add design from preview" onChange={event=>upload(event,inlineTarget.current)}/>
   <canvas ref={canvas} hidden aria-hidden="true"/>
   <div className="mockup-preview facebook-size-preview"><div className="social-device"><div className="mockup-phone-display">
    <canvas ref={header} className="social-chrome-bar" aria-label="Facebook header"/>
    <div ref={viewport} className="social-phone-viewport facebook-layout-scroll" tabIndex={0} role="region" aria-label="Scrollable Facebook image layout"><div className="inline-post-surface">
     <canvas ref={postCanvas} aria-label="Facebook post with profile caption and reactions"/>
     <InlinePostEditor profile={profile} update={updateProfile} postHeight={postGeometry.height} artHeight={postGeometry.artHeight} geometry={postGeometry} onLogo={addLogo}/>
     {postReady&&<div className="inline-artwork-editor">{artworkHitRegions(layout,postGeometry.height,postGeometry.artHeight,postGeometry.engagementHeight).map(({index,left,top,width,height})=><button type="button" className="inline-edit-hit inline-artwork-hit" key={index} aria-label={`Add or replace image ${index+1}`} title={`Click to ${images[key(index)]?'replace':'add'} image ${index+1}`} style={{left:`${left}%`,top:`${top}%`,width:`${width}%`,height:`${height}%`}} onClick={()=>pickPhoto(index)}/>)}</div>}
    </div></div>
    <canvas ref={footer} className="social-chrome-bar" aria-label="Fixed Facebook menu"/>
   </div></div><p className="mockup-note">Click an image to add a design. Scroll inside the phone to see the rest of the post.</p></div>
  </div></div>
 </section>
}
export function FacebookCarousel(){
 const [activeCard,setActiveCard]=useState(0),[cardHeight,setCardHeight]=useState(1080),[mode,setMode]=useState('cards'),[count,setCount]=useState(4),[cards,setCards]=useState({}),[panorama,setPanorama]=useState(null),[logo,setLogo]=useState(null),[page,setPage]=useState('KBZ Bank'),[caption,setCaption]=useState('Your campaign message'),[headline,setHeadline]=useState('Learn more'),[fit,setFit]=useState('cover'),[format,setFormat]=useState('png'),[error,setError]=useState(''),[ready,setReady]=useState(false),[engagement,setEngagement]=useState({...DEFAULT_FACEBOOK_ENGAGEMENT}),[geometry,setGeometry]=useState(null);
 const preview=useRef(null),slide=useRef(null),viewport=useRef(null),header=useRef(null),footer=useRef(null);const total=mode==='panorama'?4:count,exportHeight=mode==='panorama'?1080:cardHeight;
 useEffect(()=>{drawSocialChrome(header.current,'header');drawSocialChrome(footer.current,'footer')},[]);
 const cardCanvas=useCallback(i=>{const c=document.createElement('canvas');c.width=1080;c.height=exportHeight;const ctx=c.getContext('2d');if(mode==='panorama'&&panorama){ctx.fillStyle='#fff';ctx.fillRect(0,0,1080,1080);const side=Math.min(panorama.height,panorama.width/4);ctx.drawImage(panorama,(panorama.width-side*4)/2+i*side,(panorama.height-side)/2,side,side,0,0,1080,1080)}else paint(ctx,cards[i],0,0,1080,exportHeight,fit);return c},[mode,panorama,cards,fit,exportHeight]);
 const upload=async(event,where)=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;setError('');try{const img=await readArtwork(file);if(where==='logo')setLogo(img);else if(where==='panorama'){if(Math.abs(img.width/img.height-4)>.1)throw Error('Use a 4:1 panorama, for example 4320 × 1080 px.');setPanorama(img)}else setCards(current=>({...current,[where]:img}))}catch(err){setError(err.message)}};
 const update=(key,value)=>{if(key==='name')setPage(value);else if(key==='caption')setCaption(value);else setEngagement(current=>({...current,[key]:value}))};
 const profile={...engagement,logo,name:page,caption,date:engagement.date||'Sponsored · Public'};
 useEffect(()=>{let cancelled=false;setReady(false);(async()=>{try{
  await loadFacebookFonts();if(cancelled)return;
  const art=document.createElement('canvas');art.width=1200;const side=1040,cardH=side*exportHeight/1080;art.height=Math.ceil(cardH+260);const ctx=art.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,art.width,art.height);
  const current=Math.min(activeCard,total-1);for(let offset=0;offset<2;offset++){const index=current+offset;if(index>=total)break;const x=40+offset*1072;ctx.drawImage(cardCanvas(index),x,0,side,cardH);ctx.fillStyle='#f0f2f5';ctx.fillRect(x,cardH,side,160);ctx.fillStyle='#17212b';ctx.font='600 46px Inter,"Noto Sans Myanmar",sans-serif';ctx.fillText(headline,x+30,cardH+94,side-300);ctx.fillStyle='#dbe0e5';ctx.beginPath();ctx.roundRect(x+side-260,cardH+38,232,86,12);ctx.fill();ctx.fillStyle='#17212b';ctx.font='36px Inter,sans-serif';ctx.fillText('Learn more',x+side-240,cardH+94)}
  for(let i=0;i<total;i++){ctx.fillStyle=i===current?'#0866ff':'#c1c7ce';ctx.beginPath();ctx.arc(600+(i-(total-1)/2)*32,art.height-46,8,0,Math.PI*2);ctx.fill()}
  const next=renderFacebookPost(preview.current,art,{...engagement,logo,name:page,caption,date:engagement.date||'Sponsored · Public'});setGeometry(next);animateMockup(preview.current);setReady(true);
 }catch{if(!cancelled)setError('Unable to render carousel preview.')}})();return()=>{cancelled=true}},[mode,count,cards,panorama,logo,page,caption,headline,fit,activeCard,cardCanvas,total,exportHeight,engagement]);
 const complete=mode==='panorama'?Boolean(panorama):Array.from({length:total},(_,i)=>cards[i]).every(Boolean);
 const download=async()=>{try{saveCanvas(await captureFacebookPhone(preview.current,viewport.current,header.current,footer.current),'facebook-carousel-mobile-mockup',format,setError)}catch{setError('Unable to export carousel mockup.')}};
 return <section className="mockup-studio"><header><div><h2>Facebook Mobile Carousel Ad Mockup</h2><p>Add card designs. Click the profile, text or comments in the phone to edit.</p></div></header><div className="mockup-layout">
  <div className="mockup-controls"><label>Artwork mode<select value={mode} onChange={e=>{setMode(e.target.value);setActiveCard(0)}}><option value="cards">Separate card designs</option><option value="panorama">One panorama · 4 cards</option></select></label>
   {mode==='cards'?<><label>Card size<select value={cardHeight} onChange={e=>setCardHeight(Number(e.target.value))}><option value={1080}>1080 × 1080 · Square</option><option value={1350}>1080 × 1350 · Portrait</option><option value={1920}>1080 × 1920 · Story</option></select></label><label>Card count<select value={count} onChange={e=>{setCount(Number(e.target.value));setActiveCard(0)}}>{Array.from({length:9},(_,i)=><option key={i} value={i+2}>{i+2} cards</option>)}</select></label>{Array.from({length:count},(_,i)=><label key={i}>Card {i+1} · 1080 × {exportHeight} px<DesignImageInput accept="image/png,image/jpeg" onChange={e=>upload(e,i)}/></label>)}</>:<label>Panorama · 4320 × 1080 px or 1943 × 480 px<DesignImageInput accept="image/png,image/jpeg" onChange={e=>upload(e,'panorama')}/></label>}
   <label>Your Logo<DesignImageInput buttonText="Add logo" accept="image/png,image/jpeg" onChange={e=>upload(e,'logo')}/></label><label>Page name<input value={page} maxLength={70} onChange={e=>setPage(e.target.value)}/></label><label>Caption · English / Myanmar<textarea value={caption} maxLength={500} onChange={e=>setCaption(e.target.value)}/></label><label>Card headline<input value={headline} maxLength={60} onChange={e=>setHeadline(e.target.value)}/></label><label>Image fitting<select value={fit} onChange={e=>setFit(e.target.value)}><option value="cover">Fill card · centre crop</option><option value="contain">Show entire artwork</option></select></label><label>Download format<select value={format} onChange={e=>setFormat(e.target.value)}><option value="png">PNG</option><option value="jpeg">JPEG</option></select></label>
   <button type="button" className="btn btn-primary" disabled={!ready||!complete} onClick={download}>Download carousel mockup</button><button type="button" className="btn btn-outline" disabled={!ready} onClick={()=>saveCanvas(preview.current,'facebook-carousel-full-post',format,setError)}>Download full carousel post</button>
   {Array.from({length:total},(_,i)=><button type="button" key={i} className="btn btn-outline" disabled={mode==='panorama'?!panorama:!cards[i]} onClick={()=>saveCanvas(cardCanvas(i),`carousel-card-${i+1}-1080x${exportHeight}`,format,setError)}>Download card {i+1} · 1080 × {exportHeight}</button>)}
   {error&&<p role="alert">{error}</p>}<p>Scroll inside the phone to see comments. Mobile download captures the current scroll position and selected card. Images are not saved.</p>
  </div>
  <div className="mockup-preview facebook-carousel-preview"><div className="social-device"><div className="mockup-phone-display"><canvas ref={header} className="social-chrome-bar" aria-label="Facebook header"/><div ref={viewport} className="social-phone-viewport" tabIndex={0} role="region" aria-label="Scrollable Facebook carousel post"><div className="inline-post-surface"><canvas ref={preview} aria-label="Facebook mobile carousel preview"/>{geometry&&<InlinePostEditor profile={profile} update={update} postHeight={geometry.height} artHeight={geometry.artHeight} geometry={geometry} onLogo={event=>upload(event,'logo')}/>}</div></div><canvas ref={footer} className="social-chrome-bar" aria-label="Fixed Facebook menu"/></div></div>
   <div className="mockup-switch" style={{marginTop:16}}><button type="button" className="btn btn-outline" disabled={activeCard<=0} onClick={()=>setActiveCard(value=>Math.max(0,value-1))}>Previous card</button><span>Card {Math.min(activeCard,total-1)+1} / {total}</span><button type="button" className="btn btn-outline" disabled={activeCard>=total-1} onClick={()=>setActiveCard(value=>Math.min(total-1,value+1))}>Next card</button></div>
   <div className="carousel-card-strip" ref={slide} tabIndex={0} role="region" aria-label="Scrollable carousel cards">{Array.from({length:total},(_,i)=><CarouselCard key={i} make={()=>cardCanvas(i)} label={headline} index={i}/>)}</div>
  </div></div></section>
}
function CarouselCard({make,label,index}){const ref=useRef(null);useEffect(()=>{const c=ref.current,source=make();c.width=source.width;c.height=source.height;c.getContext('2d').drawImage(source,0,0)});return <div className="carousel-card"><canvas ref={ref} aria-label={`Carousel card ${index+1}`}/><p>{label}</p></div>}
