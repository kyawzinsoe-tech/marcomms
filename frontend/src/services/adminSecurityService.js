// Worker security uses its own session-bound proof, distinct from Portal CSRF.
export async function adminSecurityRequest(path, method='GET', body) {
  if(!/^[a-z][a-z/-]*$/.test(path))throw new Error('Invalid security request.');
  const headers={'Content-Type':'application/json'};
  if(!['GET','HEAD'].includes(method)){
    const proofResponse=await fetch('/api/admin/csrf',{credentials:'same-origin',cache:'no-store'});
    const proof=await proofResponse.json();
    if(!proofResponse.ok || !proof.csrfToken)throw new Error('Please sign in again before changing security settings.');
    headers['X-CSRF-Token']=proof.csrfToken;
  }
  const response=await fetch(`/api/admin/${path}`,{method,credentials:'same-origin',cache:'no-store',headers,...(body?{body:JSON.stringify(body)}:{})});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error || 'Security request failed.');
  return result;
}
