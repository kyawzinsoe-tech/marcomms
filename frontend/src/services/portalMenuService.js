import {secureFetch} from './secureFetch';
export async function loadPortalMenus(){const response=await secureFetch('/api/portal-menus',{headers:{}});if(!response.ok)throw new Error('Unable to load portal menu settings.');return (await response.json()).hiddenMenus || [];}
