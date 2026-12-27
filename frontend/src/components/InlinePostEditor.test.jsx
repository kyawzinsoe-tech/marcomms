import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,fireEvent,screen,cleanup} from '@testing-library/react';
import {InlinePostEditor} from './InlinePostEditor';
afterEach(cleanup);
const profile={name:'KBZ Bank',date:'Public',caption:'Original caption',likes:'353',comments:'14',shares:'10',likeLabel:'Like',commentLabel:'Comment',shareLabel:'Share',reactions:['like']};
it('opens text at the clicked field and sends edited text to post state',()=>{const update=vi.fn();render(<InlinePostEditor profile={profile} update={update} postHeight={1700} artHeight={1200} onLogo={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:'Edit Page name'}));const input=screen.getByRole('textbox',{name:'Page name'});fireEvent.change(input,{target:{value:'New Page'}});expect(update).toHaveBeenCalledWith('name','New Page');fireEvent.blur(input);expect(screen.queryByRole('textbox')).toBeNull()});
it('selects a reaction and handles a profile image selection',()=>{const update=vi.fn(),onLogo=vi.fn();const {container}=render(<InlinePostEditor profile={profile} update={update} postHeight={1700} artHeight={1200} onLogo={onLogo}/>);fireEvent.click(screen.getByRole('button',{name:'Choose reactions'}));fireEvent.click(screen.getByRole('button',{name:'Love'}));expect(update).toHaveBeenCalledWith('reactions',['like','love']);fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[new File(['test'],'logo.png',{type:'image/png'})]}});expect(onLogo).toHaveBeenCalledOnce()});
it('edits the sample comment author and body directly in the preview',()=>{
 const update=vi.fn(),geometry={artTop:300,engagementTop:1500,engagement:{fields:[['commentName','Comment author',195,294,700,66],['commentText','Comment text',195,355,830,160]]}};
 render(<InlinePostEditor profile={{...profile,commentName:'KBZ Bank',commentText:'Sample comment'}} update={update} postHeight={2400} artHeight={1200} geometry={geometry} onLogo={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Edit Comment author'}));fireEvent.change(screen.getByRole('textbox',{name:'Comment author'}),{target:{value:'Updated Bank'}});expect(update).toHaveBeenCalledWith('commentName','Updated Bank');
 fireEvent.blur(screen.getByRole('textbox',{name:'Comment author'}));fireEvent.click(screen.getByRole('button',{name:'Edit Comment text'}));fireEvent.change(screen.getByRole('textbox',{name:'Comment text'}),{target:{value:'Updated sample comment'}});expect(update).toHaveBeenCalledWith('commentText','Updated sample comment');
});
it('keeps the reaction picker easy to reopen after clearing all reactions',()=>{
 render(<InlinePostEditor profile={{...profile,reactions:[]}} update={()=>{}} postHeight={2400} artHeight={1200} onLogo={()=>{}}/>);
 const button=screen.getByRole('button',{name:'Choose reactions'});expect(parseFloat(button.style.width)).toBeGreaterThanOrEqual(13);
 fireEvent.click(button);expect(screen.getByRole('button',{name:'Love'})).toBeTruthy();
});
