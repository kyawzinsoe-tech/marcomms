import {secureFetch} from '../../services/secureFetch';
const transportMessage='Server ချိတ်ဆက်မှု ပြတ်သွားပါတယ်။ ထည့်ထားသောအချက်အလက်များကို ထိန်းထားပါတယ်။ ခဏစောင့်ပြီး Save ကိုပြန်နှိပ်ပါ။';
export async function giftSetApi(path='',body,method='GET'){
 const file=body instanceof File;
 const tries=method==='GET'?2:1;
 for(let i=0;i<tries;i++){
  let response;
  try{response=await secureFetch('/api/gift-sets'+path,{method,signal:AbortSignal.timeout(45000),headers:body?{'Content-Type':file?body.type:'application/json'}:{},...(body?{body:file?body:JSON.stringify(body)}:{})});}
  catch(cause){if(i+1<tries)continue;const error=new Error(transportMessage);error.transport=true;error.cause=cause;throw error;}
  let result;try{result=await response.json();}catch{if(i+1<tries)continue;const error=new Error(response.ok?transportMessage:'Server က ခေတ္တအဆင်မပြေပါ။ ခဏစောင့်ပြီး ပြန်ကြိုးစားပါ။');error.transport=true;throw error;}
  if(!response.ok){if(method==='GET'&&[502,503,504].includes(response.status)&&i+1<tries)continue;const error=new Error(result.error||'Unable to complete the request.');error.status=response.status;throw error;}
  return result;
 }
}
