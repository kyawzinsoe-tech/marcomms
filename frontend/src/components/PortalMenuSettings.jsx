
import { secureFetch } from '../services/secureFetch';
import React,{useEffect,useState} from 'react';
import {MENU_DEFINITIONS} from '../utils/menuAccess';


export function PortalMenuSettings({hiddenMenus=[],onSaved,preview=false}){
 const [draft,setDraft]=useState(hiddenMenus),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>setDraft(hiddenMenus),[hiddenMenus]);
 const save=async()=>{setSaving(true);setMessage('');try{if(preview){onSaved(draft);setMessage('Preview only — Live settings မပြောင်းပါ။');return;}const response=await secureFetch('/api/portal-menus',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({hiddenMenus:draft})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Unable to save menus.');onSaved(data.hiddenMenus);setMessage('Portal menu settings saved.');}catch(e){setMessage(e.message);}finally{setSaving(false);}};
 return <section className="card"><h2>Portal Menu Visibility · Super Admin</h2><p>Portal တစ်ခုလုံးအတွက် Menu များကို ဖော်ပြ/ဖျောက်ရန်။ အမှန်ခြစ်ရှိလျှင် မြင်ရပါမည်။ Data နှင့် Role permissions မပြောင်းပါ။</p><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:16,margin:'20px 0'}}>{MENU_DEFINITIONS.filter(([id])=>!['dashboard','user-management'].includes(id)).map(([id,label])=><label key={id} style={{display:'flex',gap:10,alignItems:'center'}}><input type="checkbox" checked={!draft.includes(id)} disabled={saving} onChange={e=>setDraft(e.target.checked?draft.filter(m=>m!==id):[...draft,id])}/>{label}</label>)}</div><p>Dashboard နှင့် User Management ကို အမြဲဖော်ပြထားပါမည်။ တခြား Login ဝင်ထားသူများမှာ တစ်မိနစ်အတွင်း သို့မဟုတ် Refresh လုပ်ပြီး ပြောင်းလဲမှုမြင်ရပါမည်။</p><button className="btn btn-primary" disabled={saving} onClick={save}>{saving?'Saving…':'Save Portal Menus'}</button>{message && <p role="status">{message}</p>}</section>;
}
