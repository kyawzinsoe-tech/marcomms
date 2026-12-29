import {secureFetch} from './secureFetch';
export const PALETTE_GROUPS={core:'Core colour palette',secondary:'Secondary palette',accent:'Accent colours',additional:'Additional colours'};
export const BRAND_UNITS={kbz_bank:'KBZ Bank',kbz_pay:'KBZPay',kbz_comms:'Communication'};
export const hexRgb=hex=>/^#[a-f\d]{6}$/i.test(hex)?[1,3,5].map(offset=>parseInt(hex.slice(offset,offset+2),16)):null;
async function json(response){const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||'Colour palette is temporarily unavailable.');return result;}
export async function fetchBrandColours(brand,manage=false){const query=new URLSearchParams({brand});return (await json(await (manage?secureFetch:globalThis.fetch)(`/api/brand-identity/colours${manage?'/manage':''}?${query}`,{signal:AbortSignal.timeout(15000),...(!manage?{credentials:'same-origin'}:{})}))).colours||[];}
export async function saveBrandColour(colour){const {id,...body}=colour;return json(await secureFetch(`/api/brand-identity/colours${id?'/'+encodeURIComponent(id):''}`,{method:id?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));}
