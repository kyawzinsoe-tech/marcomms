import {secureFetch} from '../services/secureFetch';
import React, {useEffect, useState} from 'react';

const imageFile = file => /\.(png|jpe?g|svg)$/i.test(file?.name || '');
const autoFile = file => /\.(ttf|otf|woff2?|ai|psd|pdf)$/i.test(file?.name || '');
const maxBytes = 10 * 1024 * 1024;

export function BrandResourcePreview({file = null, resource = null, label = 'Resource preview'}) {
 const [local, setLocal] = useState(null);
 const [failedSource, setFailedSource] = useState('');
 const [converting,setConverting]=useState(null),[conversionError,setConversionError]=useState(null);
 useEffect(() => {
  let active=true,url='';const controller=new AbortController();
  setLocal(null);setConversionError(null);setConverting(null);
  if(!file||file.size>maxBytes)return;
  if(imageFile(file)){url=URL.createObjectURL(file);setLocal({file,url});}
  else if(autoFile(file)){
   setConverting(file);
   secureFetch('/api/brand-identity/preview',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(file.name)},body:file,signal:controller.signal})
    .then(async response=>{if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'Auto Preview unavailable. Add a separate preview image.');return response.blob();})
    .then(blob=>{if(!active)return;url=URL.createObjectURL(blob);setLocal({file,url});})
    .catch(error=>{if(active)setConversionError({file,message:error.message});})
    .finally(()=>{if(active)setConverting(null);});
  }
  return()=>{active=false;controller.abort();if(url)URL.revokeObjectURL(url);};
 }, [file]);
 const source = file ? (local?.file === file ? local.url : '') : (resource?.previewUrl || '');
 const visible = source && failedSource !== source;
 return <figure className="brand-editor-preview" aria-label={label}>
  <figcaption>{label}</figcaption>
  {visible ? <img src={source} alt={label} onError={() => setFailedSource(source)}/> :
   <div className="brand-editor-preview-empty">{file?.size > maxBytes ? 'Choose a file up to 10 MB.' : converting===file&&file ? 'Generating Auto Preview…' : conversionError?.file===file&&file ? conversionError.message : file && !imageFile(file) ? 'This file has no image preview. Add a separate PNG, JPG or SVG preview.' : 'No image preview available.'}</div>}
  {file ? <small>{file.name} · {Math.max(1, Math.round(file.size / 1024))} KB · {autoFile(file)?'Preview only; original not saved':'Selected, not saved'}</small> : resource && <>
   <strong>{resource.title}</strong><small>{resource.category} · {resource.fileType} · {Math.max(1, Math.round(resource.fileSize / 1024))} KB</small>
   {resource.description && <p>{resource.description}</p>}
  </>}
 </figure>;
}
