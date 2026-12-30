import React, {useEffect, useState} from 'react';

const imageFile = file => /\.(png|jpe?g|svg)$/i.test(file?.name || '');
const maxBytes = 10 * 1024 * 1024;

export function BrandResourcePreview({file = null, resource = null, label = 'Resource preview'}) {
 const [local, setLocal] = useState(null);
 const [failedSource, setFailedSource] = useState('');
 useEffect(() => {
  if (!file || !imageFile(file) || file.size > maxBytes) { setLocal(null); return; }
  const url = URL.createObjectURL(file);
  setLocal({file, url});
  return () => URL.revokeObjectURL(url);
 }, [file]);
 const source = file ? (local?.file === file ? local.url : '') : (resource?.previewUrl || '');
 const visible = source && failedSource !== source;
 return <figure className="brand-editor-preview" aria-label={label}>
  <figcaption>{label}</figcaption>
  {visible ? <img src={source} alt={label} onError={() => setFailedSource(source)}/> :
   <div className="brand-editor-preview-empty">{file?.size > maxBytes ? 'Choose a file up to 10 MB.' : file && !imageFile(file) ? 'This file has no image preview. Add a separate PNG, JPG or SVG preview.' : 'No image preview available.'}</div>}
  {file ? <small>{file.name} · {Math.max(1, Math.round(file.size / 1024))} KB · Selected, not saved</small> : resource && <>
   <strong>{resource.title}</strong><small>{resource.category} · {resource.fileType} · {Math.max(1, Math.round(resource.fileSize / 1024))} KB</small>
   {resource.description && <p>{resource.description}</p>}
  </>}
 </figure>;
}
