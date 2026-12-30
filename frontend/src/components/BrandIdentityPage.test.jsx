import React from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {BrandIdentityPage} from './BrandIdentityPage';
import {useAuth} from '../context/useAuth';
import {loadBrandResources,downloadBrandResource,publishBrandResource,updateBrandResource,deleteBrandResource} from '../services/brandIdentityService';
vi.mock('./gift-sets/GiftSetsSection',()=>({GiftSetsSection:()=> <div>Private Gift Set catalogue</div>}));
vi.mock('../context/useAuth',()=>({useAuth:vi.fn()}));
vi.mock('../services/brandIdentityService',()=>({loadBrandResources:vi.fn(),downloadBrandResource:vi.fn(),publishBrandResource:vi.fn(),setBrandResourcePublished:vi.fn(),uploadBrandPreview:vi.fn(),updateBrandResource:vi.fn(),deleteBrandResource:vi.fn(),regenerateBrandPreview:vi.fn()}));
const resource={id:'fixture',title:'Logo collection',description:'Official resource fixture',category:'Logo',brand:'kbz_bank',fileType:'ZIP',fileSize:1024,published:true};
beforeEach(()=>{vi.resetAllMocks();globalThis.fetch=vi.fn().mockResolvedValue(new Response('{}',{status:401}));useAuth.mockReturnValue({user:null,loading:false});loadBrandResources.mockResolvedValue([resource]);});
afterEach(()=>{cleanup();vi.unstubAllGlobals();window.history.replaceState({},'', '/');});
it('public visitors can browse published resources but must sign in to download',async()=>{
 render(<BrandIdentityPage/>);expect(await screen.findByText('Logo collection')).toBeTruthy();
 expect(screen.getByRole('link',{name:/Sign in to download/}).getAttribute('href')).toBe('/agency/bank');
 expect(screen.queryByRole('button',{name:/Download resource/})).toBeNull();expect(screen.queryByRole('button',{name:'Publish resource'})).toBeNull();expect(downloadBrandResource).not.toHaveBeenCalled();
});
it('Admin downloads through the protected endpoint and receives progress feedback',async()=>{
 useAuth.mockReturnValue({user:{role:'admin'},loading:false});downloadBrandResource.mockResolvedValue(undefined);
 render(<BrandIdentityPage/>);fireEvent.click(await screen.findByRole('button',{name:/Download resource/}));
 expect(await screen.findByText('Download started: Logo collection')).toBeTruthy();expect(downloadBrandResource).toHaveBeenCalledWith(resource);expect(screen.queryByRole('button',{name:'Publish resource'})).toBeNull();
});
it('staff cannot download original resources from the public page',async()=>{
 useAuth.mockReturnValue({user:{role:'viewer'},loading:false});render(<BrandIdentityPage/>);
 expect(await screen.findByRole('link',{name:/Sign in to download/})).toBeTruthy();expect(screen.queryByRole('button',{name:/Download resource/})).toBeNull();
});
it('Super Admin explicitly publishes selected files and public metadata',async()=>{
 useAuth.mockReturnValue({user:{role:'super_admin'},loading:false});publishBrandResource.mockResolvedValue({});
 render(<BrandIdentityPage/>);fireEvent.click(await screen.findByRole('button',{name:'Publish resource'}));
 fireEvent.change(screen.getByLabelText('Title'),{target:{value:'Approved resource'}});
 const file=new File(['%PDF-1.7 fixture'],'approved.pdf',{type:'application/pdf'});
 fireEvent.change(screen.getByLabelText('Original file'),{target:{files:[file]}});
 fireEvent.submit(screen.getByRole('button',{name:'Publish to KBZ Bank'}).closest('form'));
 await waitFor(()=>expect(publishBrandResource).toHaveBeenCalledWith(expect.objectContaining({title:'Approved resource',brand:'kbz_bank',published:true}),file));
 expect(await screen.findByText(/Resource published\./)).toBeTruthy();
});
it('search filters resources and does not invent results',async()=>{
 render(<BrandIdentityPage/>);await screen.findByText('Logo collection');
 fireEvent.change(screen.getByLabelText('Search brand resources'),{target:{value:'unpublished font'}});
 expect(screen.getByText('No matching resources')).toBeTruthy();expect(screen.queryByText('Logo collection')).toBeNull();
});

it('shows a published logo preview to public visitors while preserving Admin-only download',async()=>{
 loadBrandResources.mockResolvedValue([{...resource,previewUrl:'/api/brand-identity/resources/fixture/preview'}]);
 render(<BrandIdentityPage/>);
 const image=await screen.findByAltText('Logo collection preview');expect(image.getAttribute('src')).toBe('/api/brand-identity/resources/fixture/preview');
 expect(screen.getByRole('link',{name:/Sign in to download/})).toBeTruthy();expect(screen.queryByRole('button',{name:/Download resource/})).toBeNull();
 fireEvent.error(image);expect(screen.queryByAltText('Logo collection preview')).toBeNull();expect(screen.getByText('Logo collection')).toBeTruthy();
});

it('keeps Gift Sets out of Brand Identity for staff and administrators',async()=>{
 useAuth.mockReturnValue({user:{role:'super_admin'},loading:false});render(<BrandIdentityPage/>);
 await screen.findByText('Logo collection');expect(screen.queryByRole('button',{name:'Gift Sets',exact:true})).toBeNull();expect(screen.queryByText('Private Gift Set catalogue')).toBeNull();
});
it('Pay agency opens the complete identity page, stays locked to Pay and can download without Portal or management controls',async()=>{
 history.replaceState(null,'','/brand/identity?brand=kbz_bank');
 globalThis.fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({account:{name:'TEST Pay Agency',brand:'kbz_pay'},csrf:'fixture'})));
 loadBrandResources.mockResolvedValue([{...resource,id:'pay',brand:'kbz_pay',title:'Pay Guidelines'},{...resource,title:'Bank private resource'}]);downloadBrandResource.mockResolvedValue();
 render(<BrandIdentityPage/>);expect(await screen.findByText('Pay Guidelines')).toBeTruthy();
 expect(location.search).toBe('?brand=kbz_pay');expect(screen.queryByText('Bank private resource')).toBeNull();expect(screen.queryByRole('combobox',{name:'Business unit'})).toBeNull();
 expect(screen.getByRole('button',{name:'Typography'})).toBeTruthy();expect(screen.queryByRole('button',{name:'Gift Sets'})).toBeNull();expect(screen.queryByRole('link',{name:/Open Portal/})).toBeNull();expect(screen.queryByRole('button',{name:'Publish resource'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:/Download resource/}));await waitFor(()=>expect(downloadBrandResource).toHaveBeenCalledWith(expect.objectContaining({id:'pay'})));
});

it('Super Admin can edit metadata without uploading or republishing the original',async()=>{
 useAuth.mockReturnValue({user:{role:'super_admin'},loading:false});updateBrandResource.mockResolvedValue({});render(<BrandIdentityPage/>);
 fireEvent.click(await screen.findByRole('button',{name:'Edit Logo collection'}));fireEvent.change(screen.getByLabelText('Title'),{target:{value:'Updated logo'}});
 expect(screen.getByLabelText('Replace original file (optional)')).toBeTruthy();expect(screen.getByLabelText('Replace preview image (optional)')).toBeTruthy();expect(screen.getByLabelText('Brand')).toBeTruthy();expect(screen.getByLabelText('Publication status')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Save changes'}));
 await waitFor(()=>expect(updateBrandResource).toHaveBeenCalledWith('fixture',{title:'Updated logo',description:resource.description,category:'Logo',brand:'kbz_bank',published:true},null,null));expect(publishBrandResource).not.toHaveBeenCalled();
});
it('Delete needs explicit confirmation, supports cancellation and offers a separate deleted view',async()=>{
 useAuth.mockReturnValue({user:{role:'super_admin'},loading:false});deleteBrandResource.mockResolvedValue({});render(<BrandIdentityPage/>);
 fireEvent.click(await screen.findByRole('button',{name:'Delete Logo collection'}));expect(deleteBrandResource).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Cancel'}));expect(screen.queryByRole('dialog')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Delete Logo collection'}));fireEvent.click(screen.getByRole('button',{name:'Delete resource',exact:true}));await waitFor(()=>expect(deleteBrandResource).toHaveBeenCalledWith('fixture'));
 loadBrandResources.mockResolvedValue([{...resource,archived:true,published:false}]);fireEvent.click(screen.getByLabelText('Deleted resources'));
 fireEvent.click(await screen.findByRole('button',{name:'Restore Logo collection'}));await waitFor(()=>expect(updateBrandResource).toHaveBeenCalledWith('fixture',{archived:false}));
});
it('Admin and staff never receive Edit or Delete resource controls',async()=>{
 useAuth.mockReturnValue({user:{role:'admin'},loading:false});render(<BrandIdentityPage/>);await screen.findByText('Logo collection');expect(screen.queryByRole('button',{name:'Edit Logo collection'})).toBeNull();expect(screen.queryByRole('button',{name:'Delete Logo collection'})).toBeNull();expect(screen.queryByLabelText('Deleted resources')).toBeNull();
});

it('saves replacement original and preview with the edited brand and publication status',async()=>{
 useAuth.mockReturnValue({user:{role:'super_admin'},loading:false});updateBrandResource.mockResolvedValue({});render(<BrandIdentityPage/>);
 fireEvent.click(await screen.findByRole('button',{name:'Edit Logo collection'}));
 const original=new File(['%PDF-1.7 replacement'],'replacement.pdf',{type:'application/pdf'}),preview=new File(['preview'],'preview.png',{type:'image/png'});
 fireEvent.change(screen.getByLabelText('Replace original file (optional)'),{target:{files:[original]}});fireEvent.change(screen.getByLabelText('Replace preview image (optional)'),{target:{files:[preview]}});
 fireEvent.change(screen.getByLabelText('Brand'),{target:{value:'kbz_pay'}});fireEvent.change(screen.getByLabelText('Publication status'),{target:{value:'draft'}});
 fireEvent.click(screen.getByRole('button',{name:'Save changes'}));await waitFor(()=>expect(updateBrandResource).toHaveBeenCalledWith('fixture',expect.objectContaining({brand:'kbz_pay',published:false}),original,preview));
});

it('Add previews selected images before any publish request and Delete previews the chosen resource',async()=>{
 const NativeURL=globalThis.URL;vi.stubGlobal('URL',class extends NativeURL{static createObjectURL=vi.fn(()=> 'blob:selection');static revokeObjectURL=vi.fn();});
 useAuth.mockReturnValue({user:{role:'super_admin'},loading:false});loadBrandResources.mockResolvedValue([{...resource,previewUrl:'/api/brand-identity/resources/fixture/preview'}]);render(<BrandIdentityPage/>);
 fireEvent.click(await screen.findByRole('button',{name:'Publish resource'}));
 fireEvent.change(screen.getByLabelText('Original file'),{target:{files:[new File(['image'],'selected.png')]}});
 expect(await screen.findByAltText('Selected original preview')).toBeTruthy();expect(publishBrandResource).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Close publisher'}));fireEvent.click(screen.getByRole('button',{name:'Delete Logo collection'}));
 expect(screen.getByAltText('Resource to delete').getAttribute('src')).toBe('/api/brand-identity/resources/fixture/preview');expect(deleteBrandResource).not.toHaveBeenCalled();
});

it('orders all resources by the requested category sequence rather than upload date',async()=>{
 const order=['Logo','Typography','Colour','Imagery','Layout','Templates','Guidelines'];
 loadBrandResources.mockResolvedValue([...order].reverse().map((category,index)=>({...resource,id:String(index),category,title:'Resource '+category})));
 render(<BrandIdentityPage/>);await screen.findByText('Resource Logo');
 expect(screen.getAllByRole('heading',{level:3}).map(h=>h.textContent)).toEqual(order.map(category=>'Resource '+category));
});

it('opens a larger image preview without downloading or editing the original',async()=>{
 loadBrandResources.mockResolvedValue([{...resource,previewUrl:'/api/brand-identity/resources/fixture/preview'}]);render(<BrandIdentityPage/>);
 fireEvent.click(await screen.findByRole('button',{name:'View preview Logo collection'}));
 expect(screen.getByRole('dialog',{name:'Preview Logo collection'})).toBeTruthy();expect(screen.getByAltText('Logo collection enlarged preview').getAttribute('src')).toBe('/api/brand-identity/resources/fixture/preview');expect(downloadBrandResource).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Close preview'}));expect(screen.queryByRole('dialog')).toBeNull();
});
