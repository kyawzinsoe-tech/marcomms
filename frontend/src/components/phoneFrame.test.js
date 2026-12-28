import {it,expect,vi} from 'vitest';
import {PHONE_WIDTH,PHONE_HEIGHT,PHONE_INSET,PHONE_SHELL_STYLE,screenPlacement,frameScreen} from './phoneFrame';
it('maps the Page Cover image and text hit areas to the same cropped screen geometry',()=>{
 const p=screenPlacement(1080,2340,{fillScreen:true});
 expect(p.width).toBeCloseTo(PHONE_WIDTH-PHONE_INSET*2);
 expect(p.height).toBeGreaterThan(PHONE_HEIGHT-PHONE_INSET*2);
 expect(p.y).toBeLessThan(PHONE_INSET);
 expect(p.x).toBe(PHONE_INSET);
});
it('uses the same phone dimensions for portrait, landscape and platform screen ratios, without painting an outer rectangle',async()=>{
 const calls=[];
 const ctx={clearRect:vi.fn(),beginPath:vi.fn(),roundRect:vi.fn(),fill:vi.fn(),save:vi.fn(),clip:vi.fn(),fillRect:vi.fn(),drawImage:vi.fn(),restore:vi.fn()};
 const original=document.createElement.bind(document);
 vi.spyOn(document,'createElement').mockImplementation(tag=>tag==='canvas'?{getContext:()=>ctx}:original(tag));
 try{
  for(const [width,height] of [[1080,2340],[1080,1920],[1125,2436],[1640,856]]){
   const output=await frameScreen({width,height},0,0,width,height,{screenRatio:width/height});
   calls.push([output.width,output.height]);
  }
  expect(calls).toEqual(Array(4).fill([PHONE_WIDTH,PHONE_HEIGHT]));
  expect(ctx.clearRect).toHaveBeenCalledTimes(4);
  for(const args of ctx.fillRect.mock.calls)expect(args).toEqual([PHONE_INSET,PHONE_INSET,PHONE_WIDTH-PHONE_INSET*2,PHONE_HEIGHT-PHONE_INSET*2]);
  expect(PHONE_SHELL_STYLE['--mockup-phone-ratio']).toBe(`${PHONE_WIDTH} / ${PHONE_HEIGHT}`);
 }finally{vi.restoreAllMocks()}
});
