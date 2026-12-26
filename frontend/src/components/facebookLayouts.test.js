import {it,expect,vi} from 'vitest';
import {FACEBOOK_LAYOUTS,layoutRects,drawMorePhotos} from './facebookLayouts';
it('keeps visible photos inside each layout without overlap, including responsive widths',()=>{
 for(const width of [360,1200,2048])for(const layout of FACEBOOK_LAYOUTS){
  const g=layoutRects(layout,width);
  expect(g.rects.length).toBe(layout.visibleCount||layout.sizes.length);
  for(const [x,y,w,h] of g.rects){expect(x).toBeGreaterThanOrEqual(0);expect(y).toBeGreaterThanOrEqual(0);expect(w).toBeGreaterThan(0);expect(h).toBeGreaterThan(0);expect(x+w).toBeLessThanOrEqual(g.width+.001);expect(y+h).toBeLessThanOrEqual(g.height+.001)}
  for(let i=0;i<g.rects.length;i++)for(let j=i+1;j<g.rects.length;j++){const [x,y,w,h]=g.rects[i],[a,b,c,d]=g.rects[j];expect(x+w<=a+.001||a+c<=x+.001||y+h<=b+.001||b+d<=y+.001).toBe(true)}
 }
});
it('uses the supplied guide upload dimensions independently of display crops',()=>{
 const sizes=id=>FACEBOOK_LAYOUTS.find(x=>x.id===id).sizes;
 expect(sizes('square')).toEqual([[1080,1080]]);
 expect(sizes('landscape')).toEqual([[1080,566]]);
 expect(sizes('portrait')).toEqual([[1080,1350]]);
 expect(sizes('link')).toEqual([[1200,628]]);
 expect(sizes('event')).toEqual([[1920,1005]]);
 expect(sizes('page-cover')).toEqual([[820,312]]);
 expect(sizes('group-cover')).toEqual([[1640,856]]);
});
it('draws the hidden-photo count only on the last visible tile for every orientation',()=>{
 for(const orientation of ['square','vertical','horizontal'])for(const total of [6,7,20]){
  const base=FACEBOOK_LAYOUTS.find(x=>x.id===`more-${orientation}`),layout={...base,sizes:Array(total).fill(base.sizes[0])},geo=layoutRects(layout);
  const ctx={save:vi.fn(),restore:vi.fn(),fillRect:vi.fn(),fillText:vi.fn()};
  drawMorePhotos(ctx,layout,geo);
  const [x,y,w,h]=geo.rects.at(-1);
  expect(ctx.fillRect).toHaveBeenCalledWith(x,y,w,h);
  expect(ctx.fillText).toHaveBeenCalledWith(`+${total-5}`,x+w/2,y+h/2);
  expect(ctx.restore).toHaveBeenCalledOnce();
 }
});
it('never adds a count to layouts with five or fewer photos',()=>{
 for(const layout of FACEBOOK_LAYOUTS.filter(l=>!l.visibleCount)){
  const ctx={save:vi.fn(),fillText:vi.fn()};drawMorePhotos(ctx,layout,layoutRects(layout));expect(ctx.save).not.toHaveBeenCalled();expect(ctx.fillText).not.toHaveBeenCalled();
 }
});
it('matches the attached portrait and landscape arrangements',()=>{
 const geometry=id=>layoutRects(FACEBOOK_LAYOUTS.find(l=>l.id===id));
 for(const id of ['three-vertical','four-vertical']){
  const g=geometry(id);expect(g.rects[0][2]).toBe(g.rects[1][2]);expect(g.rects[0][3]).toBe(g.height);
 }
 const two=geometry('two-vertical');expect(two.rects[0][3]/two.rects[0][2]).toBeCloseTo(1.35);
 const three=geometry('three-horizontal');expect(three.rects[0][2]).toBe(three.width);expect(three.rects[1][3]).toBe(three.rects[1][2]);
 const five=geometry('five-horizontal');expect(five.rects.slice(0,2).every(r=>r[0]===0)).toBe(true);expect(five.rects.slice(2).every(r=>r[0]>0)).toBe(true);
});
it('includes all supplied feed, story, catalog and link dimensions',()=>{
 const sizes=id=>FACEBOOK_LAYOUTS.find(l=>l.id===id).sizes[0];
 expect(sizes('feed-ad-square')).toEqual([1080,1080]);expect(sizes('feed-ad-landscape')).toEqual([1080,566]);expect(sizes('feed-ad')).toEqual([1080,1350]);
 expect(sizes('story')).toEqual([1080,1920]);expect(sizes('catalog')).toEqual([1024,1024]);expect(sizes('catalog-large')).toEqual([1200,1200]);expect(sizes('link')).toEqual([1200,628]);
});

it('aligns clickable artwork regions below captions and above reactions',async()=>{
 const {artworkHitRegions}=await import('./facebookLayouts');
 for(const layout of FACEBOOK_LAYOUTS){
  const geometry=layoutRects(layout);
  for(const captionHeight of [0,640,1600]){
   const artTop=190+captionHeight,postHeight=artTop+geometry.height+210;
   const regions=artworkHitRegions(layout,postHeight,geometry.height);
   expect(regions).toHaveLength(geometry.rects.length);
   for(const region of regions){const [x,y,w,h]=geometry.rects[region.index];
    expect(region.left/100*geometry.width).toBeCloseTo(x);
    expect(region.top/100*postHeight).toBeCloseTo(artTop+y);
    expect(region.width/100*geometry.width).toBeCloseTo(w);
    expect(region.height/100*postHeight).toBeCloseTo(h);
    expect(region.top+region.height).toBeLessThanOrEqual((postHeight-210)/postHeight*100+.001);
   }
  }
 }
});
