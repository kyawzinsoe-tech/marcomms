import React from 'react';import {render,screen,fireEvent,cleanup} from '@testing-library/react';import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {BrandColourPalette} from './BrandColourPalette';import {fetchBrandColours} from '../services/brandColourService';
vi.mock('../services/brandColourService',async importOriginal=>({...await importOriginal(),fetchBrandColours:vi.fn()}));
const colour={id:'fixture',name:'Example blue',hex:'#005BAA',rgb:[0,91,170],cmyk:[100,40,0,10],pantone:'Example print code',group:'core',usage:'Approved usage fixture'};
const descriptor=Object.getOwnPropertyDescriptor(navigator,'clipboard');const writeText=vi.fn();
beforeEach(()=>{vi.clearAllMocks();fetchBrandColours.mockResolvedValue([colour]);Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}});});
afterEach(()=>{cleanup();if(descriptor)Object.defineProperty(navigator,'clipboard',descriptor);else delete navigator.clipboard;});
it('shows public swatches and approved colour values with working copy controls',async()=>{render(<BrandColourPalette brand="kbz_bank"/>);expect(await screen.findByText('Example blue')).toBeTruthy();expect(screen.getByText('Core colour palette')).toBeTruthy();expect(screen.getByText('0, 91, 170')).toBeTruthy();expect(screen.getByText('100, 40, 0, 10')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Copy Example blue HEX'}));expect(writeText).toHaveBeenCalledWith('#005BAA');expect(await screen.findByRole('status')).toBeTruthy();});
it('does not invent print references that were not supplied',async()=>{fetchBrandColours.mockResolvedValue([{...colour,cmyk:null,pantone:''}]);render(<BrandColourPalette brand="kbz_bank"/>);await screen.findByText('Example blue');expect(screen.getAllByText('Not specified')).toHaveLength(2);expect(screen.queryByRole('button',{name:'Copy Example blue CMYK value'})).toBeNull();});
it('filters the palette by name or HEX',async()=>{render(<BrandColourPalette brand="kbz_bank" query="not present"/>);expect(await screen.findByText('No matching colours')).toBeTruthy();expect(screen.queryByText('Example blue')).toBeNull();});
it('reloads published palette changes when the public refresh control is used',async()=>{
 const {rerender}=render(<BrandColourPalette brand="kbz_bank" refreshKey={0}/>);await screen.findByText('Example blue');
 fetchBrandColours.mockResolvedValue([{...colour,name:'Updated published colour'}]);
 rerender(<BrandColourPalette brand="kbz_bank" refreshKey={1}/>);expect(await screen.findByText('Updated published colour')).toBeTruthy();expect(fetchBrandColours).toHaveBeenCalledTimes(2);
});

it('automatically generates white-mixed 100/80/60/40/20 tints and copies the calculated HEX',async()=>{
 render(<BrandColourPalette brand="kbz_bank"/>);await screen.findByText('Example blue');
 expect(screen.getByText('Primary Tint')).toBeTruthy();expect(screen.getByRole('figure',{name:'Example blue tint scale'})).toBeTruthy();
 for(const level of [100,80,60,40,20])expect(screen.getByRole('button',{name:'Copy Example blue '+level+'% tint'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Copy Example blue 80% tint'}));expect(writeText).toHaveBeenCalledWith('#337CBB');
});
