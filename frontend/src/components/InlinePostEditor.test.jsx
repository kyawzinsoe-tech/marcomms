import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,fireEvent,screen,cleanup} from '@testing-library/react';
import {InlinePostEditor} from './InlinePostEditor';
afterEach(cleanup);
const profile={name:'KBZ Bank',date:'Public',caption:'Original caption',likes:'353',comments:'14',shares:'10',likeLabel:'Like',commentLabel:'Comment',shareLabel:'Share',reactions:['like']};
it('opens text at the clicked field and sends edited text to post state',()=>{const update=vi.fn();render(<InlinePostEditor profile={profile} update={update} postHeight={1700} artHeight={1200} onLogo={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:'Edit Page name'}));const input=screen.getByRole('textbox',{name:'Page name'});fireEvent.change(input,{target:{value:'New Page'}});expect(update).toHaveBeenCalledWith('name','New Page');fireEvent.blur(input);expect(screen.queryByRole('textbox')).toBeNull()});
it('selects a reaction and handles a profile image selection',()=>{const update=vi.fn(),onLogo=vi.fn();const {container}=render(<InlinePostEditor profile={profile} update={update} postHeight={1700} artHeight={1200} onLogo={onLogo}/>);fireEvent.click(screen.getByRole('button',{name:'Choose reactions'}));fireEvent.click(screen.getByRole('button',{name:'Love'}));expect(update).toHaveBeenCalledWith('reactions',['like','love']);fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[new File(['test'],'logo.png',{type:'image/png'})]}});expect(onLogo).toHaveBeenCalledOnce()});
