import React,{useRef,useState} from 'react';
import {POST_REACTIONS,DEFAULT_FACEBOOK_ENGAGEMENT} from './facebookPost';
import {REACTION_GROUP} from './facebookEngagement';
export function InlinePostEditor({profile,update,postHeight,artHeight,geometry,onLogo}){
 const [active,setActive]=useState(null),[showReactions,setShowReactions]=useState(false),file=useRef(null);
 const artTop=geometry?.artTop??postHeight-artHeight-210,engagementTop=geometry?.engagementTop??artTop+artHeight;
 const captionHeight=Math.max(48,artTop-190);
 const footerFields=geometry?.engagement?.fields??[['likes','Reaction count',135,27,105,68],['comments','Comment count',350,27,105,68],['shares','Share count',560,27,105,68]];
 const fields=[['name','Page name',180,25,900,65],['date','Date / visibility',180,97,900,62],['caption','Post caption',30,180,1140,captionHeight],...footerFields.map(([key,label,x,y,w,h])=>[key,label,x,engagementTop+y,w,h])];
 const chosen=profile.reactions||DEFAULT_FACEBOOK_ENGAGEMENT.reactions,reactionLeft=Math.max(740,Math.min(1040,REACTION_GROUP.right-(chosen.length-1)*REACTION_GROUP.spacing-REACTION_GROUP.radius-4));
 return <div className="inline-post-editor" style={{height:'100%'}}>
  <input ref={file} type="file" accept="image/png,image/jpeg" hidden onChange={onLogo}/>
  <button type="button" className="inline-edit-hit" aria-label="Change profile picture" style={{left:'2.5%',top:`${29/postHeight*100}%`,width:'9.67%',height:`${116/postHeight*100}%`}} onClick={()=>file.current.click()}/>
  {fields.map(([key,label,x,y,w,h])=>{const style={left:`${x/12}%`,top:`${y/postHeight*100}%`,width:`${w/12}%`,height:`${h/postHeight*100}%`};return active===key?<textarea key={key} aria-label={label} className="inline-post-input" style={style} value={profile[key]??DEFAULT_FACEBOOK_ENGAGEMENT[key]??''} autoFocus maxLength={key==='caption'||key==='commentText'?1600:100} onChange={e=>update(key,e.target.value)} onBlur={()=>setActive(null)} onKeyDown={e=>{if(e.key==='Escape')setActive(null)}}/>:<button type="button" key={key} className="inline-edit-hit" style={style} aria-label={`Edit ${label}`} title={`Click to edit ${label}`} onClick={()=>setActive(key)}/>})}
  <button type="button" className="inline-edit-hit" aria-label="Choose reactions" style={{left:`${Math.max(740,reactionLeft)/12}%`,top:`${(engagementTop+23)/postHeight*100}%`,width:`${(1200-Math.max(740,reactionLeft))/12}%`,height:`${80/postHeight*100}%`}} onClick={()=>setShowReactions(value=>!value)}/>
  {showReactions&&<div className="inline-reaction-picker" style={{top:`${Math.max(0,engagementTop-90)/postHeight*100}%`}}>{POST_REACTIONS.map(([key,emoji,label])=><button type="button" key={key} title={label} aria-label={label} aria-pressed={chosen.includes(key)} onClick={()=>update('reactions',chosen.includes(key)?chosen.filter(value=>value!==key):[...chosen,key])}>{emoji}</button>)}<button type="button" aria-label="Close reaction picker" onClick={()=>setShowReactions(false)}>×</button></div>}
 </div>
}
