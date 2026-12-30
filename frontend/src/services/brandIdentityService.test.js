import {it,expect,vi,afterEach} from 'vitest';
import {secureFetch} from './secureFetch';
import {publishBrandResource,updateBrandResource} from './brandIdentityService';
vi.mock('./secureFetch',()=>({secureFetch:vi.fn()}));
afterEach(()=>vi.resetAllMocks());
it('reports a preview failure separately after successful publication without creating the resource twice',async()=>{
 secureFetch.mockResolvedValueOnce(new Response(JSON.stringify({resource:{id:'fixture'}}),{status:201})).mockResolvedValueOnce(new Response(JSON.stringify({error:'Unavailable'}),{status:503}));
 const result=await publishBrandResource({title:'Fixture',category:'Logo',brand:'kbz_bank',published:true},new File(['fixture'],'fixture.zip'),new File(['fixture'],'preview.png'));
 expect(result.resource.id).toBe('fixture');expect(result.previewWarning).toMatch(/published, but its preview/);
 expect(secureFetch.mock.calls.filter(([,options])=>options.method==='POST')).toHaveLength(1);
 expect(secureFetch.mock.calls[1][0]).toBe('/api/brand-identity/resources/fixture/preview');
});

it('sends metadata and both replacement files as one bounded update request',async()=>{
 secureFetch.mockResolvedValue(new Response(JSON.stringify({resource:{id:'fixture'}})));
 const original=new File(['%PDF-new'],'new.pdf'),preview=new File(['preview'],'preview.png');
 await updateBrandResource('fixture',{title:'Updated',brand:'kbz_pay',published:false},original,preview);
 expect(secureFetch).toHaveBeenCalledTimes(1);const [url,options]=secureFetch.mock.calls[0];expect(url).toBe('/api/brand-identity/resources/fixture');expect(options.method).toBe('PUT');
 const data=JSON.parse(atob(options.headers['X-Brand-Metadata']));expect(data).toMatchObject({title:'Updated',brand:'kbz_pay',published:false,fileName:'new.pdf',previewName:'preview.png',originalBytes:8,previewBytes:7});expect(options.body.size).toBe(15);
});
