export const EMPTY_GIFT={name:'',category:'',description:'',designDetails:'',contentsText:'',price:'',stock:0,archived:false};
export function parseGiftContents(value){
 const rows=String(value).split('\n').map(s=>s.trim()).filter(Boolean);
 if(!rows.length||rows.length>30)throw Error('ပါဝင်ပစ္စည်း ၁ မှ ၃၀ အထိ တစ်ကြောင်းစီ ထည့်ပါ။');
 return rows.map(row=>{const normalized=row.replace(/[၀-၉]/g,c=>String(c.charCodeAt(0)-0x1040));const m=normalized.match(/^(.*?)\s*[×x]\s*(\d+)\s*$/i);const name=(m?m[1]:row).trim(),quantity=m?Number(m[2]):1;if(!name||name.length>120||quantity<1||quantity>10000)throw Error('ပစ္စည်းအမည်နှင့် အရေအတွက် မှန်ကန်စွာ ထည့်ပါ။');return{name,quantity};});
}
