import React from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {it,expect,vi,afterEach,beforeEach} from 'vitest';
import {secureFetch} from '../services/secureFetch';
vi.mock('../services/secureFetch',()=>({secureFetch:vi.fn()}));
import {BrandResourcePreview} from './BrandResourcePreview';
beforeEach(()=>{const NativeURL=globalThis.URL;vi.stubGlobal('URL',class extends NativeURL{static createObjectURL=vi.fn().mockReturnValueOnce('blob:first').mockReturnValue('blob:next');static revokeObjectURL=vi.fn();});});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.resetAllMocks();});
it('previews a selected image without uploading and releases image URLs on replacement and close',async()=>{
 const first=new File(['image'],'first.png'),next=new File(['next'],'next.jpg');
 const {rerender,unmount}=render(<BrandResourcePreview file={first} label="Selected image"/>);
 expect((await screen.findByAltText('Selected image')).getAttribute('src')).toBe('blob:first');
 expect(screen.getByText(/first.png/)).toBeTruthy();expect(screen.getByText(/not saved/)).toBeTruthy();
 rerender(<BrandResourcePreview file={next} label="Selected image"/>);
 await waitFor(()=>expect(screen.getByAltText('Selected image').getAttribute('src')).toBe('blob:next'));
 expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:first');unmount();expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:next');
});
it('shows the exact existing resource image and details in the Delete preview',()=>{
 render(<BrandResourcePreview resource={{title:'Approved logo',category:'Logo',fileType:'PNG',fileSize:2048,description:'Test description',previewUrl:'/api/brand-identity/resources/test/preview'}} label="Resource to delete"/>);
 expect(screen.getByAltText('Resource to delete').getAttribute('src')).toBe('/api/brand-identity/resources/test/preview');expect(screen.getByText('Approved logo')).toBeTruthy();expect(screen.getByText('Test description')).toBeTruthy();
});
it('does not interpret PDF or ZIP files as images and handles failed image decoding',()=>{
 const {rerender}=render(<BrandResourcePreview file={new File(['zip'],'artwork.zip')}/>);
 expect(URL.createObjectURL).not.toHaveBeenCalled();expect(screen.getByText(/no image preview/)).toBeTruthy();
 rerender(<BrandResourcePreview file={new File(['bad'],'broken.png')}/>);fireEvent.error(screen.getByRole('img'));expect(screen.queryByRole('img')).toBeNull();expect(screen.getByText('No image preview available.')).toBeTruthy();
});

it('requests an ephemeral Font/AI/PSD preview and falls back to a separate image on conversion failure',async()=>{
 secureFetch.mockResolvedValueOnce(new Response(new Blob(['png'],{type:'image/png'}))).mockResolvedValueOnce(new Response(JSON.stringify({error:'Add a separate preview image.'}),{status:422}));
 const {rerender}=render(<BrandResourcePreview file={new File(['font'],'font.woff2')} label="Auto preview"/>);
 expect((await screen.findByAltText('Auto preview')).getAttribute('src')).toBe('blob:first');
 expect(secureFetch.mock.calls[0][0]).toBe('/api/brand-identity/preview');expect(secureFetch.mock.calls[0][1].headers['X-File-Name']).toBe('font.woff2');
 rerender(<BrandResourcePreview file={new File(['legacy AI'],'legacy.ai')} label="Auto preview"/>);
 expect(await screen.findByText('Add a separate preview image.')).toBeTruthy();expect(screen.queryByRole('img')).toBeNull();
});
