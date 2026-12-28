import {it,expect,vi,afterEach} from 'vitest';
import {giftSetApi} from './giftSetApi';
import {secureFetch} from '../../services/secureFetch';
vi.mock('../../services/secureFetch',()=>({secureFetch:vi.fn()}));
afterEach(()=>vi.clearAllMocks());
it('retries a read after a temporary closed connection',async()=>{
 secureFetch.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce({ok:true,json:async()=>({items:[]})});
 expect(await giftSetApi()).toEqual({items:[]});expect(secureFetch).toHaveBeenCalledTimes(2);
});
it('never silently retries a write and returns an actionable transport error',async()=>{
 secureFetch.mockRejectedValue(new TypeError('Failed to fetch'));
 await expect(giftSetApi('',{name:'Gift'},'POST')).rejects.toMatchObject({transport:true});expect(secureFetch).toHaveBeenCalledTimes(1);
});
it('does not retry authentication or permission failures',async()=>{
 secureFetch.mockResolvedValue({ok:false,status:403,json:async()=>({error:'Access denied.'})});
 await expect(giftSetApi()).rejects.toMatchObject({status:403,message:'Access denied.'});expect(secureFetch).toHaveBeenCalledTimes(1);
});
