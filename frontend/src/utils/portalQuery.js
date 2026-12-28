export const MOCKUP_TABS=['kbzpay','social','splash','oa','carousel','sizes','giftset'];
// Retain only supported navigation choices; discard unrelated tracking queries.
export function cleanPortalQuery(pathname,search){
 const input=new URLSearchParams(search),output=new URLSearchParams();
 const brand=input.get('brand'),mockup=input.get('mockup');
 if(/^\/brand\/identity(?:\/(?:colors|gift-sets))?\/?$/.test(pathname)&&['kbz_bank','kbz_pay','kbz_comms'].includes(brand))output.set('brand',brand);
 if((pathname==='/'||pathname==='/index.html')&&MOCKUP_TABS.includes(mockup))output.set('mockup',mockup);
 const query=output.toString();return query?'?'+query:'';
}
