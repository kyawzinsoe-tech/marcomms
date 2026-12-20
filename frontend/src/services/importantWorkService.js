import { secureFetch } from './secureFetch';
import { hasSession } from './authService';
import { handleApiResponse } from './api';

async function request(path = '', options = {}) {
  const token = hasSession();
  if (!token) throw new Error('Authentication required.');
  const response = await secureFetch(`/api/important-work${path}`, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}),  ...(options.headers || {}) }
  }).then(handleApiResponse);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to process important work reminder.');
  return data;
}

export const fetchImportantWork = (options={}) => request(options.deleted?'/?deleted=true':'/').then((data) => data.items || []);
export const createImportantWork = (item) => request('/', { method: 'POST', body: JSON.stringify(item) }).then((data) => data.item);
export const updateImportantWork = (id, item) => request(Object.keys(item).length===1&&'designDriveUrl' in item?`/${id}/submit-review`:`/${id}`, { method: Object.keys(item).length===1&&'designDriveUrl' in item?'POST':'PUT', body: JSON.stringify(item) }).then((data) => data.item);
export const deleteImportantWork = (id,version) => request(`/${id}`, { method: 'DELETE',body:JSON.stringify({version}) });

export const approveImportantWork=id=>request(`/${id}/approve`,{method:'POST'}).then(d=>d.item);
export const fetchDesignTeams=()=>request('/teams').then(d=>d.groups);
export const saveDesignTeams=groups=>request('/teams',{method:'PUT',body:JSON.stringify({groups})}).then(d=>d.groups);
export const fetchBusinessContacts=()=>request('/contacts').then(d=>d.contacts);
export const addBusinessContact=item=>request('/contacts',{method:'POST',body:JSON.stringify(item)}).then(d=>d.contacts);
export const deleteBusinessContact=id=>request(`/contacts/${id}`,{method:'DELETE'}).then(d=>d.contacts);
export const markDesignSent=id=>request(`/${id}/sent`,{method:'POST'}).then(d=>d.item);
export const fetchCreativePositions=()=>request('/members/positions').then(d=>d.positions);
export const fetchCreativeMembers=()=>request('/members').then(d=>d.members);
export const addCreativeMember=item=>request('/members',{method:'POST',body:JSON.stringify(item)}).then(d=>d.member);
export const editCreativeMember=(id,item)=>request(`/members/${id}`,{method:'PUT',body:JSON.stringify(item)}).then(d=>d.member);
export const deleteCreativeMember=id=>request(`/members/${id}`,{method:'DELETE'});

export const requestDesignRevision=(id,note)=>request(`/${id}/revision`,{method:'POST',body:JSON.stringify({note})});
export const submitDesignRevision=(id,designDriveUrl)=>request(`/${id}/revised-check`,{method:'POST',body:JSON.stringify({designDriveUrl})});
export const emailDesignBP=id=>request(`/${id}/email-bp`,{method:'POST'});

export const checkAssignedDesigner=id=>request(`/${id}/designer-check`,{method:'POST',body:JSON.stringify({})});

export const uploadWorkBrief=(id,file)=>request(`/${id}/brief`,{method:'PUT',body:file,headers:{'Content-Type':file.type,'X-File-Name':file.name}});
export async function downloadWorkBrief(id){const res=await secureFetch(`/api/important-work/${id}/brief`,{headers:{}}).then(handleApiResponse);if(!res.ok)throw Error('Unable to open this private brief.');const url=URL.createObjectURL(await res.blob());const a=document.createElement('a');a.href=url;a.download='Brief';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

export const acceptProductionDesign=id=>request(`/${id}/accept-production`,{method:'POST'});

export const sendPrintFiles=(id,printReadyUrl)=>request(`/${id}/send-print`,{method:'POST',body:JSON.stringify({printReadyUrl})});

export const moveImportantWork=(id,boardGroup,version)=>request(`/${id}/board`,{method:'PATCH',body:JSON.stringify({boardGroup,version})}).then(d=>d.item);

export const actOnImportantWork=(id,action,version,fields={})=>request(`/${id}/task`,{method:'PATCH',body:JSON.stringify({...fields,action,version})}).then(d=>d.item);

export const fetchWorkBoard=()=>request('/board-columns');
export const changeWorkBoard=body=>request('/board-columns',{method:'PATCH',body:JSON.stringify(body)});

export const restoreImportantWork=(id,boardGroup,version)=>request(`/${id}/restore`,{method:'POST',body:JSON.stringify({boardGroup,version})}).then(data=>data.item);
