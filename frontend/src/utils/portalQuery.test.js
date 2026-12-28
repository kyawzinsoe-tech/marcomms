import {it,expect} from 'vitest';
import {cleanPortalQuery} from './portalQuery';
it('preserves Facebook mockup links through initial URL cleanup',()=>{
 for(const tab of ['sizes','carousel','giftset'])expect(cleanPortalQuery('/',`?mockup=${tab}&utm_source=test`)).toBe(`?mockup=${tab}`);
});
it('drops unsupported mockup values and keeps validated brand selections',()=>{
 expect(cleanPortalQuery('/','?mockup=unknown&utm_source=test')).toBe('');
 expect(cleanPortalQuery('/brand/identity','?brand=kbz_bank&mockup=sizes')).toBe('?brand=kbz_bank');
 expect(cleanPortalQuery('/index.html','?mockup=social')).toBe('?mockup=social');
 expect(cleanPortalQuery('/admin','?mockup=sizes')).toBe('');
});
