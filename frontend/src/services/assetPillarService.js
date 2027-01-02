import {secureFetch} from './secureFetch';
export async function pillarApi(path='',method='GET',body){const response=await secureFetch('/api/asset-pillars'+path,{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Unable to update asset menus.');return data;}
