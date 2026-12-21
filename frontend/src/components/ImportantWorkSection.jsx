import { BrandLoading } from './BrandLoading';
import {restoreImportantWork,fetchWorkBoard,changeWorkBoard,actOnImportantWork,moveImportantWork,sendPrintFiles,uploadWorkBrief,downloadWorkBrief} from '../services/importantWorkService';
import {DesignReviewFile} from './DesignReviewFile';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { BellRing, Loader2, Pencil, Save, Trash2, X } from 'lucide-react';
import { createImportantWork, deleteImportantWork, fetchImportantWork, updateImportantWork, approveImportantWork } from '../services/importantWorkService';
import './ImportantWorkSection.css';
import {ImportantWorkCalendar} from './ImportantWorkCalendar';
import {ImportantWorkList} from './ImportantWorkList';
import {ImportantWorkTaskPanel} from './ImportantWorkTaskPanel';
import {CreativeMembers} from './CreativeMembers';
import {fetchCreativePositions,fetchCreativeMembers,addCreativeMember,editCreativeMember,deleteCreativeMember} from '../services/importantWorkService';
import {BusinessContacts} from './BusinessContacts';
import {fetchBusinessContacts,addBusinessContact,deleteBusinessContact,markDesignSent} from '../services/importantWorkService';
import {requestDesignRevision,submitDesignRevision,checkAssignedDesigner,emailDesignBP} from '../services/importantWorkService';
import {DESIGN_TEAM_DEFAULTS} from '../services/designTeamDefaults';
import {fetchDesignTeams,saveDesignTeams} from '../services/importantWorkService';

const WORK_GROUPS=['Today Urgent','Tomorrow','Main Campaign','WIP','Video & Photo','KBZ Bank','KBZPay','Comms Team','Pay & Bank Seasonal','MiniApp','KBZPay Market'];
const ownsBrief=(item,user)=>item.canViewBrief===true||String(item.createdBy?._id||item.createdBy||'')===String(user?._id||user?.id||'__none__')||item.designerEmail===user?.email;
const EMPTY_FORM = { boardGroup:'WIP', description:'', projectName:'', parentTask:'', title: '', designerName: '', supervisorName: '', process: 'Planned', startDate:'', dueDate: '', designType:'Print',printDestination:'Production',supplierName:'', designDriveUrl:'',designChecked:false,designerEmail:'',merchandisingEmail:'',businessUnit:'Bank',businessHeadEmail:'',bpEmail:'' };
const EDIT_ROLES = new Set(['super_admin', 'admin', 'head_brand']);

const DEFAULT_DATA_SOURCE={restoreImportantWork,fetchWorkBoard,changeWorkBoard,actOnImportantWork,moveImportantWork,sendPrintFiles,fetchCreativePositions,requestDesignRevision,submitDesignRevision,checkAssignedDesigner,emailDesignBP,fetchImportantWork,createImportantWork,updateImportantWork,deleteImportantWork,approveImportantWork,fetchDesignTeams,saveDesignTeams,fetchBusinessContacts,addBusinessContact,deleteBusinessContact,markDesignSent,fetchCreativeMembers,addCreativeMember,editCreativeMember,deleteCreativeMember};
export function ImportantWorkSection({ user, users = [], onNotify, dataSource=DEFAULT_DATA_SOURCE }) {
  const [board,setBoard]=useState({columns:WORK_GROUPS.map(key=>({key,name:key})),version:0});
  const [columnEditor,setColumnEditor]=useState(null);
  const [columnName,setColumnName]=useState('');
  const columnKeys=board.columns.map(column=>column.key);
  const columnLabel=key=>board.columns.find(column=>column.key===key)?.name||key;
  const [trash,setTrash]=useState(false);
  const [view,setView]=useState('board');
  const [query,setQuery]=useState('');
  const [unit,setUnit]=useState('All');
  const [sort,setSort]=useState('due');
  const [dragged,setDragged]=useState(null);
  const [moving,setMoving]=useState(false);
  const [notice,setNotice]=useState('');
  const [showForm,setShowForm]=useState(false);
  const [brief,setBrief]=useState(null);
  const [contacts,setContacts]=useState([]);
  const [members,setMembers]=useState([]);
  const [groups,setGroups]=useState(Object.fromEntries(Object.keys(DESIGN_TEAM_DEFAULTS).map(k=>[k,[]])));
  const [linkTarget,setLinkTarget]=useState(null);
  const [linkValue,setLinkValue]=useState('');
  const [printTarget,setPrintTarget]=useState(null);
  const [printUrl,setPrintUrl]=useState('');
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const canAssign=user?.role==='super_admin'||['Creative Head','Art Director'].includes(user?.designApprovalRole??({'suhnin.phway@kbzbank.com':'Creative Head','kyawzin.soe@kbzbank.com':'Art Director'}[user?.email]))||user?.canAssignDesignWork===true;
  const approvalRole=user?.designApprovalRole??({'suhnin.phway@kbzbank.com':'Creative Head','kyawzin.soe@kbzbank.com':'Art Director'}[user?.email]);
  const canEdit=['Creative Head','Art Director'].includes(approvalRole);
  const canManage=user?.role==='super_admin'||canEdit||canAssign;
  const [opened,setOpened]=useState(null);
  const closePanel=useRef(null);
  const openedId=opened?._id;
  useEffect(()=>{if(!openedId)return;closePanel.current?.focus();const escape=e=>{if(e.key==='Escape')setOpened(null)};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape)},[openedId]);
  const hasAccount=email=>members.some(member=>member.email===email&&member.hasPortalAccount===true);
  const selected=items.find(item=>item._id===opened?._id)||opened;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [work,teams,roster,accounts,workBoard]=await Promise.all([
        dataSource.fetchImportantWork(trash?{deleted:true}:{}),dataSource.fetchDesignTeams?.(),
        dataSource.fetchCreativeMembers?.(),dataSource.fetchBusinessContacts?.(),dataSource.fetchWorkBoard?.()
      ]);
      setItems(work);if(workBoard)setBoard(workBoard);if(teams)setGroups(teams);if(roster)setMembers(roster);if(accounts)setContacts(accounts);setError('');
    }
    catch (loadError) { setError(loadError.message); }
    finally { setLoading(false); }
  }, [dataSource,trash]);

  useEffect(() => { load(); }, [load]);
  const modalOpen=showForm||Boolean(columnEditor);
  useEffect(()=>{
   if(!modalOpen)return;const previous=document.body.style.overflow,origin=document.activeElement;document.body.style.overflow='hidden';
   const dialog=document.querySelector('.work-editor,.work-column-dialog');dialog?.querySelector('input,button')?.focus();
   const keyboard=event=>{const controls=[...(dialog?.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')||[])];if(event.key==='Escape'){setShowForm(false);setColumnEditor(null);}if(event.key==='Tab'&&controls.length){const first=controls[0],last=controls.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};
   window.addEventListener('keydown',keyboard);return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',keyboard);if(origin?.isConnected)origin.focus();};
  },[modalOpen]);
  const setField = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const resetForm = () => { setForm(EMPTY_FORM); setEditingId(null); setError('');setBrief(null);setShowForm(false); };

  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const saved = editingId ? await dataSource.updateImportantWork(editingId, form) : await dataSource.createImportantWork(form);
      if(brief) {try{await uploadWorkBrief(saved?._id||editingId,brief)}catch(e){await load();throw Error('Project saved, but brief upload failed: '+e.message)}}
      onNotify?.(editingId ? 'Important work updated.' : 'Important work added.', 'success');
      resetForm(); await load();
    } catch (saveError) { setError(saveError.message); }
    finally { setSaving(false); }
  };

  const edit = (item) => {
    setOpened(null);setShowForm(true);setBrief(null);setEditingId(item._id);
    setForm({ boardGroup:item.boardGroup||'WIP', description:item.description||'', projectName:item.projectName||'', parentTask:item.parentTask||'', title: item.title || '', designerName: item.designerName || '', supervisorName: item.supervisorName || '', process: ['Approved','Completed'].includes(item.process)?'Review':item.process||'Planned', startDate:item.startDate||'', dueDate: item.dueDate || '', printDestination:item.printDestination||'Production',supplierName:item.supplierName||'',designType:item.designType||'Print',designDriveUrl:item.designDriveUrl||'',designChecked:item.designChecked||false,designerEmail:item.designerEmail||'',merchandisingEmail:item.merchandisingEmail||'',businessUnit:item.businessUnit||'Bank',businessHeadEmail:item.businessHeadEmail||'',bpEmail:item.bpEmail||'' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const visibleItems=items.filter(item=>(unit==='All'||item.businessUnit===unit)&&[item.title,item.projectName,item.parentTask,item.designerName,item.supervisorName].some(value=>String(value||'').toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>sort==='title'?a.title.localeCompare(b.title):String(a.dueDate).localeCompare(String(b.dueDate)));
  const moveCard=async(item,boardGroup)=>{
    if(moving||!canManage||boardGroup===(item.boardGroup||'WIP'))return;
    setMoving(true);setError('');setNotice('Saving column…');
    try {const updated=await dataSource.moveImportantWork(item._id,boardGroup,item.__v??0);setItems(current=>current.map(row=>row._id===updated._id?updated:row));setNotice(`Moved to ${boardGroup}. Saved.`);}
    catch(error){setError(error.message);setNotice('Column was not changed.');}
    finally{setMoving(false);setDragged(null);}
  };

  const canCommentTask=item=>canManage||Boolean((user?._id||user?.id)&&String(item.createdBy?._id||item.createdBy)===String(user?._id||user?.id))||[item.designerEmail,item.businessHeadEmail,item.bpEmail,item.merchandisingEmail].some(email=>email&&email===user?.email);
  const canCompleteTask=item=>canManage||item.designerEmail===user?.email;
  const taskAction=async(item,action,fields={})=>{
   setMoving(true);setError('');setNotice('Saving…');
   try{const updated=await dataSource.actOnImportantWork(item._id,action,item.__v??0,fields);setItems(current=>current.map(row=>row._id===updated._id?updated:row));setNotice('Task saved.');return true;}
   catch(error){setError(error.message);setNotice('Task was not changed.');return false;}
   finally{setMoving(false)}
  };
  const [revisionTarget,setRevisionTarget]=useState(null);
  const [revisionText,setRevisionText]=useState('');
  const runAction=async(action)=>{setSaving(true);setError('');try{await action();await load()}catch(e){setError(e.message)}finally{setSaving(false)}};
  const approve=async item=>{if(!window.confirm(`Final approve “${item.title}” and its Drive file?`))return;setSaving(true);try{await dataSource.approveImportantWork(item._id);await load();}catch(e){setError(e.message)}finally{setSaving(false)}};
  const remove = async (item) => {
    if (!window.confirm(`Move “${item.title}” to Trash? You can restore it later.`)) return;
    try {
      await dataSource.deleteImportantWork(item._id,item.__v??0);
      if(opened?._id===item._id)setOpened(null);
      if (editingId === item._id) resetForm();
      onNotify?.('Task moved to Trash.', 'success');
      await load();
    } catch (deleteError) { setError(deleteError.message); }
  };

  const renderWorkflow=item=><div className="work-detail-workflow"><span data-label="Supervisor">{item.supervisorName}</span><span data-label="Designer">{item.designerName}</span><span data-label="Process"><b className="process-badge">{item.process==='Planned'?'Assigned':item.process}</b>{item.revisionNote&&<small className="revision-note"><b>Revised:</b> {item.revisionNote}</small>}{item.revisionSubmittedAt&&item.process==='Review'&&<small className="review-alert">Revised Check · Ready for approval</small>}{(item.designChecks||[]).map(c=><small className="work-design-type" key={c.slot}>✓ {c.slot==='Art Director'?'Checked By KZS':'Designer Check'}: {c.name} · {c.email} · {new Date(c.at).toLocaleString()}</small>)}{(item.designApprovals||[]).map(a=><small className="work-design-type" key={a.email}>Approved by {a.slot}: {a.name} · {a.email} · {new Date(a.at).toLocaleString()}</small>)}{item.businessUnit&&<small className="work-design-type">{item.businessUnit} · BP: {item.bpEmail}</small>}{item.sentAt&&<small className="work-design-type">Sent · {item.bpEmail} · {new Date(item.sentAt).toLocaleString()}</small>}{item.designType==='Print'&&item.approvalStatus==='Approved'&&!item.handoffTo&&<small className="work-design-type">Approved · Awaiting Print-ready Link</small>}{item.printReadyUrl&&<a href={item.printReadyUrl} target="_blank" rel="noopener noreferrer">Open Print-ready File ↗</a>}{item.handoffTo&&<small className="work-design-type">{item.handoffTo==='Production'?(item.productionOrder?'Production Order Created':item.productionAcceptedAt?'Accepted by Production':'Ready for Production'):`Ready for ${item.handoffTo}`}{item.recipientName?` · ${item.recipientName}`:''}</small>}</span><time data-label="Due Date" dateTime={item.dueDate}>{item.startDate?`${item.startDate} – ${item.dueDate}`:item.dueDate}</time>
        <div className="important-work-actions" data-label="Actions">{item.designType==='Print'&&item.approvalStatus==='Approved'&&!item.handoffTo&&(canEdit||item.designerEmail===user?.email)&&<button className="btn btn-primary" onClick={()=>{setPrintTarget(item);setPrintUrl(item.printReadyUrl||'')}}>Add Print-ready Link &amp; Send</button>}{item.designerEmail===user?.email&&item.designDriveUrl&&['Review','Approved','Completed'].includes(item.process)&&<button className="btn btn-outline" disabled={saving||(item.designChecks||[]).some(c=>c.slot==='Designer'&&c.url===item.designDriveUrl)} onClick={()=>{if(window.confirm(`Confirm Designer Check for “${item.title}”? Your name, email, time and design link will be recorded.`))runAction(()=>dataSource.checkAssignedDesigner(item._id))}}>{(item.designChecks||[]).some(c=>c.slot==='Designer'&&c.url===item.designDriveUrl)?'Designer Checked ✓':'Designer Check'}</button>}{item.designerEmail===user?.email&&item.approvalStatus!=='Approved'&&!item.handoffTo&&item.process!=='Review'&&item.process!=='Revision'&&<button className="btn btn-outline" onClick={()=>{setLinkTarget(item);setLinkValue(item.designDriveUrl||'')}}>Submit for Review</button>}{item.designType==='Video & Photography'&&item.approvalStatus==='Approved'&&!item.sentAt&&item.bpEmail&&(canEdit||item.designerEmail===user?.email)&&<button className="btn btn-primary" disabled={saving} onClick={async()=>{if(!window.confirm(`Mark Sent to ${item.bpEmail}? This records delivery inside the Portal; it does not email or change Drive access.`))return;setSaving(true);try{await dataSource.markDesignSent(item._id);await load()}catch(e){setError(e.message)}finally{setSaving(false)}}}>Mark Sent</button>}{item.designerEmail===user?.email&&item.revisionNote&&item.approvalStatus!=='Approved'&&!item.handoffTo&&['Revision','Review'].includes(item.process)&&<button className="btn btn-primary" disabled={saving||!item.designDriveUrl} onClick={()=>runAction(()=>dataSource.submitDesignRevision(item._id,item.designDriveUrl))}>Resubmit for Review</button>}
{canEdit&&item.process==='Review'&&!item.handoffTo&&item.approvalStatus!=='Approved'&&<><button className="btn btn-outline" disabled={saving} onClick={()=>{setRevisionTarget(item);setRevisionText('')}}>Revised</button></>}
{canEdit&&item.designType==='Other'&&item.approvalStatus==='Approved'&&!item.sentAt&&item.bpEmail&&<button className="btn btn-primary" disabled={saving} onClick={()=>{if(window.confirm(`Email approved design “${item.title}” and Drive link ${item.designDriveUrl} to ${item.bpEmail}?`))runAction(()=>dataSource.emailDesignBP(item._id))}}>Email BP</button>}
{canManage && <>{canManage&&!item.handoffTo&&<button type="button" aria-label={`Edit ${item.title}`} onClick={() => edit(item)}><Pencil size={15} /></button>}{canManage&&!item.handoffTo&&<button type="button" className="danger" aria-label={`Delete ${item.title}`} onClick={() => remove(item)}><Trash2 size={15} /></button>}{canEdit&&!item.handoffTo&&item.process==='Review'&&item.approvalStatus!=='Approved'&&<button type="button" className="btn btn-primary" disabled={saving||!item.designDriveUrl} onClick={()=>approve(item)}>Approve Design</button>}</>}</div>
      </div>;
  const changeColumn=async(action,fields={})=>{setMoving(true);setError('');try{const updated=await dataSource.changeWorkBoard({key:columnEditor?.key,version:board.version,action,...fields});setBoard(updated);setColumnEditor(null);setNotice('Board saved.');}catch(e){setError(e.message)}finally{setMoving(false)}};
  const renderColumnPicker=item=><>{canManage&&<label className="work-column-picker">Column<select aria-label={`Move ${item.title}`} disabled={moving} value={item.boardGroup||'WIP'} onChange={e=>moveCard(item,e.target.value)}>{columnKeys.map(value=><option key={value} value={value}>{columnLabel(value)}</option>)}</select></label>}</>;
  const addTask=(group=columnKeys[0],date='')=>{if(!canManage||!columnKeys.length)return;setOpened(null);setBrief(null);setForm({...EMPTY_FORM,boardGroup:group,dueDate:date});setEditingId(null);setShowForm(true)};
  const restore=async item=>{if(!columnKeys.length){setError('Add a section before restoring this task.');return;}setMoving(true);try{await dataSource.restoreImportantWork(item._id,columnKeys.includes(item.boardGroup)?item.boardGroup:columnKeys[0],item.__v??0);setItems(rows=>rows.filter(row=>row._id!==item._id));setNotice('Task restored.');}catch(error){setError(error.message);}finally{setMoving(false)}};
  return <section className={`important-work-page ${selected?'has-work-detail':''}`}>
    <header className="important-work-header"><div><h2><BellRing size={22} /> Important Work</h2><p>Design work, responsibility, process and due date.</p></div><span>{items.length} work item{items.length === 1 ? '' : 's'}</span></header>
    <div className="work-view-tabs" role="tablist" aria-label="Work view">{['list','board','calendar'].map(value=><button key={value} role="tab" aria-selected={view===value} className={view===value?'selected':''} onClick={()=>setView(value)}>{value[0].toUpperCase()+value.slice(1)}</button>)}</div><div className="work-toolbar">    {<button className="btn btn-primary add-important-work" type="button" disabled={!canManage||!columnKeys.length||trash} title={!canManage?"Assign ချခွင့်လိုအပ်ပါသည်":""} aria-expanded={showForm} onClick={()=>{setOpened(null);if(!showForm){setForm({...EMPTY_FORM,boardGroup:columnKeys.includes('WIP')?'WIP':columnKeys[0]});setEditingId(null);setBrief(null)}setShowForm(v=>!v)}}>{showForm?'Hide Important Work Form':'+ Add task'}</button>}<input aria-label="Search work" placeholder="Search tasks or people" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter business unit" value={unit} onChange={e=>setUnit(e.target.value)}>{['All','Bank','Pay','Comms'].map(value=><option key={value}>{value}</option>)}</select><select aria-label="Sort work" value={sort} onChange={e=>setSort(e.target.value)}><option value="due">Due date</option><option value="title">Task name</option></select><button onClick={load} disabled={loading||moving}>Refresh</button>{canManage&&<button aria-pressed={trash} onClick={()=>{setOpened(null);setTrash(value=>!value);setNotice('')}}>{trash?'Back to board':'Trash'}</button>}</div>
    <p className="work-save-status" role="status">{notice||`${visibleItems.length} tasks`}</p>
    {canEdit&&items.some(i=>i.revisionSubmittedAt&&i.process==='Review')&&<div className="review-alert" role="status">🔔 Revised Check ပြီးပါပြီ — {items.filter(i=>i.revisionSubmittedAt&&i.process==='Review').map(i=>i.title).join(', ')} · Drive Link ကိုဖွင့်စစ်ပြီး Approve သို့မဟုတ် Revised ရွေးပါ။</div>}
    {error && <div className="error-banner">{error}</div>}

    {canManage && showForm && <div className="work-editor-overlay"><form className="important-work-form work-editor" role="dialog" aria-modal="true" aria-labelledby="work-editor-title" onSubmit={save}>
      <header className="work-editor-header"><div><h3 id="work-editor-title">{editingId ? 'Edit task' : 'Add task'}</h3><p>Task details, assignment and delivery.</p></div><button type="button" aria-label="Close task form" disabled={saving} onClick={resetForm}><X size={18}/></button></header>
      <div className="work-editor-body">{error&&<p role="alert" className="work-panel-error">{error}</p>}
      <label>Work Title<input required maxLength="160" value={form.title} onChange={(e) => setField('title', e.target.value)} /></label>
<section className="work-editor-section"><h4>Assignment & dates</h4><label>Business Unit<select value={form.businessUnit} onChange={e=>{setField('businessUnit',e.target.value);setField('businessHeadEmail','');setField('bpEmail','')}}>{['Bank','Pay','Comms'].map(u=><option key={u}>{u}</option>)}</select></label>
      <label>{form.businessUnit} BP (optional)<select value={form.bpEmail} onChange={e=>setField('bpEmail',e.target.value)}><option value="">No BP assigned</option>{contacts.filter(c=>c.unit===form.businessUnit&&c.kind==='BP').map(c=><option key={c._id} value={c.email}>{c.name} · {c.email}</option>)}</select><small>BP မရွေးဘဲ သိမ်းနိုင်ပါသည်။ BP သို့ပို့ရန် လိုအပ်ချိန်တွင် ရွေးပေးပါ။</small></label>
      <label>Assigned Designer / Creator<select required value={form.designerEmail} onChange={e=>{setField('designerEmail',e.target.value);setField('designerName',members.find(m=>m.email===e.target.value)?.name||users.find(u=>u.email===e.target.value)?.name||e.target.value)}}><option value="">Select team member</option>{['Designer','Video & Photography','Copy'].map(team=><optgroup key={team} label={team}>{groups[team].filter(hasAccount).map(email=><option key={email} value={email}>{members.find(m=>m.email===email)?.name||users.find(u=>u.email===email)?.name||email}</option>)}</optgroup>)}</select></label>
      <label>Supervising Designer<input required list="supervisor-users" maxLength="120" value={form.supervisorName} onChange={(e) => setField('supervisorName', e.target.value)} placeholder="Select or type a supervisor" /></label>
      <datalist id="designer-users">{users.map((item) => <option key={item.id || item._id} value={item.name}>{item.email}</option>)}</datalist><datalist id="supervisor-users"><option value="Kyaw Zin Soe">kyawzin.soe@kbzbank.com</option><option value="Su Hnin Phway">suhnin.phway@kbzbank.com</option>{users.map((item) => <option key={item.id || item._id} value={item.name}>{item.jobTitle || item.role}</option>)}</datalist>

      <label>Start Date<input type="date" value={form.startDate} max={form.dueDate||undefined} onChange={e=>setField('startDate',e.target.value)}/></label><label>End Date<input required min={form.startDate||undefined} type="date" value={form.dueDate} onChange={(e) => setField('dueDate', e.target.value)} /></label>
<small>Assign ချရန် Portal account ရှိပြီးသား team member ကိုသာ ရွေးနိုင်ပါသည်။</small></section><section className="work-editor-section"><h4>Project & column</h4>      <label>Project<input maxLength="160" value={form.projectName} onChange={e=>setField('projectName',e.target.value)} placeholder="Project name"/></label><label>Parent task<input maxLength="160" value={form.parentTask} onChange={e=>setField('parentTask',e.target.value)} placeholder="Optional parent task"/></label><label>Work Group<select value={form.boardGroup} onChange={e=>setField('boardGroup',e.target.value)}>{columnKeys.map(g=><option key={g} value={g}>{columnLabel(g)}</option>)}</select></label></section><section className="work-editor-section"><h4>Brief & files</h4>      <label className="work-drive-field">Brief Description<textarea maxLength="2000" value={form.description} onChange={e=>setField('description',e.target.value)} placeholder="အလုပ်အကြောင်း၊ လိုအပ်ချက်နှင့် လမ်းညွှန်ချက်"/><small>Assigned Designer နှင့် Assign ချသူသာ မြင်ရမည်။</small></label>
      <label>Brief File Upload<input type="file" accept="application/pdf,image/png,image/jpeg" onChange={e=>setBrief(e.target.files[0]||null)}/><small>PDF / PNG / JPEG · 8 MB အထိ · သီးသန့်သိမ်းမည်။</small></label>
      <label className="work-drive-field">Review Design / Slides Link<input type="url" value={form.designDriveUrl} onChange={e=>setField('designDriveUrl',e.target.value)} placeholder="https://drive.google.com/file/d/FILE_ID/view"/><small>Design စကတည်းက Link ထည့်နိုင်ပါသည်။ Final Approval မတိုင်မီ နောက်ဆုံးဖိုင်ဖြစ်ကြောင်းစစ်ပါ။</small></label>

</section><section className="work-editor-section"><h4>Design & handoff</h4>      <label>Design Type<select value={form.designType} onChange={e=>setField('designType',e.target.value)}><option value="Social">Social Design</option><option value="Video & Photography">Video & Photography</option><option value="Print">Print Design</option><option value="Other">Other → BP Email</option></select></label>
      {form.designType==='Print'&&<label>Print Destination<select value={form.printDestination} onChange={e=>setField('printDestination',e.target.value)}><option value="Production">Merchandising / Production Team</option><option value="Supplier">External Supplier</option></select></label>}
      {form.designType==='Print'&&form.printDestination==='Supplier'&&<label>External Supplier Name *<input required value={form.supplierName} onChange={e=>setField('supplierName',e.target.value)}/><small>Approved ဖိုင်ကို Supplier ဆက်ပေးရန် မှတ်တမ်းထားမည်။ Drive access အလိုအလျောက် မပြောင်းပါ။</small></label>}
      {form.designType==='Print'&&form.printDestination!=='Supplier'&&<label>Assigned Merchandiser *<select required value={form.merchandisingEmail} onChange={e=>setField('merchandisingEmail',e.target.value)}><option value="">Select Merchandising member</option>{groups.Merchandising.filter(hasAccount).map(email=><option key={email} value={email}>{members.find(m=>m.email===email)?.name||users.find(u=>u.email===email)?.name||email}</option>)}</select><small>Head / Art Director Approve ပြီးလျှင် တာဝန်ခံက လက်ခံပြီး Order ဆက်လုပ်ပါမည်။</small></label>}
</section></div><footer className="work-form-actions"><button type="button" className="btn btn-outline" disabled={saving} onClick={resetForm}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} />} {saving?'Saving…':editingId?'Update':'Save'}</button></footer>
    </form></div>}
    {selected&&!trash&&<ImportantWorkTaskPanel key={selected._id} item={selected} user={user} canManage={canManage} canComplete={canCompleteTask(selected)} canComment={canCommentTask(selected)} busy={moving||saving} notice={notice} error={error} onAction={taskAction} onClose={()=>{const id=selected._id;setOpened(null);requestAnimationFrame(()=>document.getElementById(`work-card-${id}`)?.focus())}} onDesignEdit={edit} onTrash={remove} renderColumn={renderColumnPicker} renderWorkflow={renderWorkflow} closeRef={closePanel} brief={<BriefDetails item={selected} user={user} onError={setError}/>}/>}


    {trash?<div className="work-trash"><h3>Trash</h3><p>Tasks keep their comments, files and production history. Restore them to bring them back to the board.</p>{loading?<BrandLoading/>:items.length?items.map(item=><article key={item._id}><span>{item.title}</span><button disabled={moving||!columnKeys.length} onClick={()=>restore(item)}>Restore task</button></article>):<p>Trash is empty.</p>}</div>:loading ? <BrandLoading message="Loading important work…"/> : view==='calendar'?<ImportantWorkCalendar items={visibleItems} onOpen={setOpened} onAdd={date=>addTask(columnKeys[0],date)} onReschedule={(item,dates)=>taskAction(item,'details',dates)} canManage={canManage&&columnKeys.length>0} busy={moving}/>:view==='list'?<ImportantWorkList items={visibleItems} columns={board.columns} onOpen={setOpened} onComplete={(item,completed)=>taskAction(item,'complete',{completed})} onAdd={addTask} canManage={canManage} canComplete={canCompleteTask} busy={moving} users={users} user={user}/>:<div className={`work-board work-view-${view}`} aria-busy={moving}>{[...new Set([...columnKeys,...items.map(item=>item.boardGroup||'WIP')])].map(group=><section className="work-board-column" key={group} onDragOver={e=>{if(canManage&&!moving)e.preventDefault()}} onDrop={e=>{e.preventDefault();const item=items.find(row=>row._id===dragged);if(item)moveCard(item,group)}}><h3>{columnLabel(group)}<span>{visibleItems.filter(i=>(i.boardGroup||'WIP')===group).length}</span>{canManage&&dataSource.changeWorkBoard&&<button type="button" className="work-column-menu" aria-label={`Edit column ${columnLabel(group)}`} onClick={()=>{setColumnEditor({key:group});setColumnName(columnLabel(group));setError('')}}>•••</button>}</h3><div className="work-board-cards">{visibleItems.filter(i=>(i.boardGroup||'WIP')===group).map((item) => <article className={`important-work-row ${selected?._id===item._id?'work-card-selected':''}`} key={item._id} draggable={canManage&&!moving} onDragStart={e=>{setDragged(item._id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',item._id)}} onDragEnd={()=>setDragged(null)}>
        {item.parentTask&&<span className="work-card-project">{item.parentTask} ›</span>}<div className="work-card-heading"><input type="checkbox" aria-label={`Complete ${item.title}`} checked={Boolean(item.taskCompleted)} disabled={moving||!canCompleteTask(item)} onChange={e=>taskAction(item,'complete',{completed:e.target.checked})}/><button id={`work-card-${item._id}`} className={`work-card-title ${item.taskCompleted?'work-task-completed':''}`} onClick={()=>setOpened(item)}>{item.title}</button></div>{item.projectName&&<span className={`work-project-tag work-unit-${item.businessUnit||'Bank'}`}>{item.projectName}</span>}<div className="work-card-meta"><span>{item.designerName}</span><time className={item.dueDate<new Date().toLocaleDateString('en-CA')&&item.process!=='Completed'?'work-overdue':''} dateTime={item.dueDate}>{item.startDate?`${item.startDate} – ${item.dueDate}`:item.dueDate}</time><span className="work-task-counts">{item.comments?.length>0&&<span aria-label={`${item.comments.length} comments`}>◯ {item.comments.length}</span>}{item.subtasks?.length>0&&<span aria-label={`${item.subtasks.length} subtasks`}>☷ {item.subtasks.length}</span>}</span></div>

</article>)}<button className="btn btn-outline" disabled={!canManage} onClick={()=>{setOpened(null);setBrief(null);setForm({...EMPTY_FORM,boardGroup:group});setEditingId(null);setShowForm(true);window.scrollTo({top:0,behavior:'smooth'})}}>+ Add task</button></div></section>)}{canManage&&dataSource.changeWorkBoard&&<button className="work-add-section" onClick={()=>{setColumnEditor({adding:true});setColumnName('');setError('')}}>+ Add section</button>}{!columnKeys.length&&<p className="work-empty-board">No sections yet. Add a section to start organizing tasks.</p>}</div>}
    {columnEditor&&<div className="modal-overlay"><form className="work-column-dialog" role="dialog" aria-modal="true" aria-label="Edit board column" onSubmit={e=>{e.preventDefault();changeColumn(columnEditor.adding?'add':'rename',{name:columnName})}}><header><h3>{columnEditor.adding?'Add section':'Edit column'}</h3><button type="button" aria-label="Close column settings" disabled={moving} onClick={()=>setColumnEditor(null)}><X size={18}/></button></header>{error&&<p role="alert" className="work-panel-error">{error}</p>}<label>Column name<input required maxLength={80} value={columnName} onChange={e=>setColumnName(e.target.value)}/></label>{!columnEditor.adding&&<label>Position<select aria-label="Column position" disabled={moving} value={columnKeys.indexOf(columnEditor.key)} onChange={e=>changeColumn('move',{to:Number(e.target.value)})}>{board.columns.map((column,index)=><option key={column.key} value={index}>{index+1} · {column.name}</option>)}</select></label>}<p>{columnEditor.adding?'Name your new section. You can move tasks into it after saving.':columnKeys.length===1?'This is the last section. You can delete it when empty and add a new section at any time.':'Move tasks to another section before deleting. Clear search and filters to see hidden tasks.'}</p><footer>{!columnEditor.adding&&<button type="button" className="work-delete-column" disabled={moving||items.some(item=>(item.boardGroup||'WIP')===columnEditor.key)} onClick={()=>{if(window.confirm(`Delete empty column “${columnLabel(columnEditor.key)}”?`))changeColumn('delete')}}>Delete column</button>}<button type="submit" disabled={moving}>{moving?'Saving…':columnEditor.adding?'Add section':'Save name'}</button></footer></form></div>}
    {revisionTarget&&<div className="modal-overlay"><form className="modal-card revision-modal" onSubmit={e=>{e.preventDefault();runAction(async()=>{await dataSource.requestDesignRevision(revisionTarget._id,revisionText);setRevisionTarget(null)})}}><h3>Revised · {revisionTarget.title}</h3><label>ပြင်ဆင်ရမည့် အကြောင်းအရာ *<textarea required maxLength="2000" value={revisionText} onChange={e=>setRevisionText(e.target.value)} /></label><div className="modal-footer"><button type="button" className="btn btn-outline" onClick={()=>setRevisionTarget(null)}>Cancel</button><button className="btn btn-primary" disabled={saving}>Send Revision to Designer</button></div></form></div>}
    {printTarget&&<div className="modal-overlay"><form className="modal-card" onSubmit={async e=>{e.preventDefault();if(!window.confirm(`Send print-ready files to ${printTarget.printDestination==='Supplier'?printTarget.supplierName:printTarget.merchandisingEmail}?`))return;setSaving(true);try{await dataSource.sendPrintFiles(printTarget._id,printUrl);setPrintTarget(null);await load()}catch(err){setError(err.message)}finally{setSaving(false)}}}><h3>Print-ready File · {printTarget.title}</h3><p>Design Approved ပြီးပါပြီ။ ပုံနှိပ်ရန် နောက်ဆုံး AI/PDF ဖိုင် သို့မဟုတ် Folder Link ထည့်ပါ။</p><label>Print-ready Drive Link<input required type="url" value={printUrl} onChange={e=>setPrintUrl(e.target.value)} placeholder="https://drive.google.com/file/d/FILE_ID/view"/></label><button type="button" className="btn btn-outline" onClick={()=>setPrintUrl(printTarget.designDriveUrl||'')}>Use same link as Review</button><p>ပို့မည့်သူ: {printTarget.printDestination==='Supplier'?printTarget.supplierName:printTarget.merchandisingEmail} · Portal တွင်လွှဲပေးခြင်းဖြစ်ပြီး Drive access ကိုမပြောင်းပါ။</p><div className="modal-footer"><button type="button" className="btn btn-outline" onClick={()=>setPrintTarget(null)}>Cancel</button><button className="btn btn-primary" disabled={saving}>{printTarget.printDestination==='Supplier'?'Send to Supplier':'Send to Merchandising'}</button></div></form></div>}
    {linkTarget&&<div className="modal-overlay"><form className="modal-card" onSubmit={async e=>{e.preventDefault();setSaving(true);try{await dataSource.updateImportantWork(linkTarget._id,{designDriveUrl:linkValue});setLinkTarget(null);await load()}catch(err){setError(err.message)}finally{setSaving(false)}}}><h3>Design Drive Link · {linkTarget.title}</h3><label>Google Drive Link<input required type="url" value={linkValue} onChange={e=>setLinkValue(e.target.value)}/></label><p>Save ပြီးလျှင် Head Review အတွက် ပို့ပါမည်။</p><div className="modal-footer"><button type="button" className="btn btn-outline" onClick={()=>setLinkTarget(null)}>Cancel</button><button className="btn btn-primary" disabled={saving}>Submit for Review</button></div></form></div>}
    {user?.role==='super_admin'&&<details className="work-setup"><summary>Creative team</summary><CreativeMembers members={members} dataSource={dataSource} onReload={load} onError={setError}/></details>}
    {user?.role==='super_admin'&&<details className="work-setup"><summary>Business contacts</summary><BusinessContacts contacts={contacts} onChange={setContacts} dataSource={dataSource} user={user} onError={setError}/></details>}
  </section>;
}

export function BriefDetails({item,user,onError}){if(!ownsBrief(item,user))return null;if(!item.description&&!item.briefName)return null;return <details className="work-brief"><summary>View Brief · Private</summary><div>{item.description&&<p>{item.description}</p>}{item.briefName&&<button type="button" className="btn btn-outline" onClick={()=>downloadWorkBrief(item._id).catch(e=>onError?.(e.message))}>Open Brief · {item.briefName}</button>}<small>Assign ချသူနှင့် Assigned Designer သာ မြင်နိုင်ပါသည်။</small></div></details>}
