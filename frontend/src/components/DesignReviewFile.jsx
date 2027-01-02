import {designPreviewUrl} from '../utils/designPreviewUrl';
import React,{useState} from 'react';

export function DesignReviewFile({url,title,previewOnly=false}){
 const[open,setOpen]=useState(false),[sampleLink,setSampleLink]=useState('');
 const link=previewOnly?sampleLink:url,embed=designPreviewUrl(link);
 return <div className="design-review-file"><div className="design-review-file-actions">{link&&embed&&<a className="btn btn-outline" href={link} target="_blank" rel="noopener noreferrer">Open Drive / Slides ↗</a>}<button type="button" className="btn btn-outline" onClick={()=>setOpen(true)}>Preview Design / Slides</button></div>
 {open&&<div className="modal-overlay" onClick={()=>setOpen(false)}><section className="design-preview-dialog" role="dialog" aria-modal="true" aria-label={`Design Preview · ${title}`} onClick={e=>e.stopPropagation()}><header><div><h3>{title}</h3><p>Design Review · Google Drive / Presentation Slides</p></div><button type="button" className="btn btn-outline" onClick={()=>setOpen(false)}>Close ✕</button></header>
 {previewOnly&&<label>စမ်းကြည့်ရန် Drive File သို့မဟုတ် Google Slides Link အပြည့်ထည့်ပါ<input type="url" value={sampleLink} onChange={e=>setSampleLink(e.target.value)} placeholder="https://docs.google.com/presentation/d/…/edit"/><small>ဤ Preview တွင်သာ အသုံးပြုမည်။ Database ထဲ မသိမ်းပါ။</small></label>}
 {embed?<iframe title={`Design preview: ${title}`} src={embed} allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:<div className="design-preview-empty">Drive File သို့မဟုတ် Google Slides Link ထည့်ပြီး စစ်ဆေးနိုင်ပါသည်။ Folder link ကို Preview မပြနိုင်ပါ။</div>}
 <footer><p>Restricted ဖိုင်ဆိုလျှင် Access ရှိသော Google Account ဖြင့်ဝင်ထားရန်လိုပါသည်။ Preview မပေါ်လျှင် Open Drive / Slides ကိုနှိပ်ပါ။</p>{embed&&<a className="btn btn-primary" href={link} target="_blank" rel="noopener noreferrer">Open Drive / Slides ↗</a>}</footer></section></div>}</div>;
}
