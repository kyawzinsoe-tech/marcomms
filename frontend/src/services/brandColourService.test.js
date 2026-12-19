import {it,expect,vi,afterEach} from 'vitest';
import {fetchBrandColours} from './brandColourService';import {secureFetch} from './secureFetch';
vi.mock('./secureFetch',()=>({secureFetch:vi.fn()}));
afterEach(()=>{vi.unstubAllGlobals();vi.clearAllMocks();});
it('loads public palettes without a session or the private-session expiry handler',async()=>{
 const request=vi.fn().mockResolvedValue(new Response('{"colours":[]}'));vi.stubGlobal('fetch',request);
 expect(await fetchBrandColours('kbz_bank')).toEqual([]);expect(request.mock.calls[0][1].credentials).toBe('omit');expect(secureFetch).not.toHaveBeenCalled();
});
it('management requests retain authenticated fetching and do not fall back to public data',async()=>{
 const publicRequest=vi.fn();vi.stubGlobal('fetch',publicRequest);secureFetch.mockResolvedValue(new Response('{"error":"Super Admin required"}',{status:403}));
 await expect(fetchBrandColours('kbz_bank',true)).rejects.toThrow('Super Admin required');expect(publicRequest).not.toHaveBeenCalled();expect(secureFetch.mock.calls[0][0]).toContain('/colours/manage?');
});
