import {secureFetch} from './secureFetch';
async function json(response){const data=await response.json().catch(()=>({}));if(!response.ok)throw Object.assign(new Error(data.error||'Brand resources are temporarily unavailable.'),{status:response.status});return data;}
export async function loadBrandResources(manage=false,includeDeleted=false){return (await json(await (manage?secureFetch:globalThis.fetch)(`/api/brand-identity${manage?'/manage'+(includeDeleted?'?includeDeleted=true':''):''}`,{signal:AbortSignal.timeout(20000),...(!manage?{credentials:'same-origin'}:{})}))).resources || [];}
export async function publishBrandResource(metadata,file,previewFile=null){
 if(!file||file.size<1||file.size>10*1024*1024)throw Error('Choose a file up to 10 MB.');
 const bytes=new TextEncoder().encode(JSON.stringify({...metadata,fileName:file.name}));
 const header=btoa(String.fromCharCode(...bytes));
 const result=await json(await secureFetch('/api/brand-identity/resources',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Brand-Metadata':header},body:file,signal:AbortSignal.timeout(45000)}));
 if(previewFile){try{await uploadBrandPreview(result.resource.id,previewFile);result.previewWarning='';}catch{result.previewWarning='Resource published, but its preview was not saved. Use Add / replace preview to retry.';}}
 return result;
}
export async function setBrandResourcePublished(id,published){return json(await secureFetch(`/api/brand-identity/resources/${encodeURIComponent(id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({published})}));}
export async function downloadBrandResource(resource){
 const response=await secureFetch(`/api/brand-identity/resources/${encodeURIComponent(resource.id)}/download`,{signal:AbortSignal.timeout(45000)});
 if(!response.ok)return json(response);
 const url=URL.createObjectURL(await response.blob());const link=document.createElement('a');link.href=url;
 link.download=`${resource.title.replace(/[^a-zA-Z0-9_-]/g,'_')}.${resource.fileType.toLowerCase()}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export async function uploadBrandPreview(id,file){
 if(!file||file.size<1||file.size>10*1024*1024)throw Error('Choose a preview image up to 10 MB.');
 return json(await secureFetch(`/api/brand-identity/resources/${encodeURIComponent(id)}/preview`,{method:'PUT',headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(file.name)},body:file,signal:AbortSignal.timeout(45000)}));
}

export async function updateBrandResource(id,changes,file=null,previewFile=null){
 const url=`/api/brand-identity/resources/${encodeURIComponent(id)}`;
 if(!file&&!previewFile)return json(await secureFetch(url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(changes)}));
 for(const selected of [file,previewFile])if(selected&&(selected.size<1||selected.size>10*1024*1024))throw Error('Choose files up to 10 MB each.');
 const metadata={...changes,originalBytes:file?.size||0,previewBytes:previewFile?.size||0,fileName:file?.name,previewName:previewFile?.name};
 const header=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(metadata))));
 return json(await secureFetch(url,{method:'PUT',headers:{'Content-Type':'application/octet-stream','X-Brand-Metadata':header},body:new Blob([...(file?[file]:[]),...(previewFile?[previewFile]:[])]),signal:AbortSignal.timeout(45000)}));
}
export async function deleteBrandResource(id){return json(await secureFetch(`/api/brand-identity/resources/${encodeURIComponent(id)}`,{method:'DELETE'}));}

export async function regenerateBrandPreview(id){return json(await secureFetch(`/api/brand-identity/resources/${encodeURIComponent(id)}/preview/regenerate`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(45000)}));}
