import {it,expect,vi} from 'vitest';
import {DEFAULT_FACEBOOK_ENGAGEMENT,engagementLayout,drawFacebookEngagement} from './facebookEngagement';
import {renderFacebookPost} from './facebookPost';
import {artworkHitRegions,FACEBOOK_LAYOUTS,layoutRects} from './facebookLayouts';
function context(){const calls={};return new Proxy({measureText:text=>({width:Array.from(text).length*22})},{get(target,key){if(key in target)return target[key];return calls[key]??(calls[key]=vi.fn())},set(target,key,value){target[key]=value;return true}})}
it('uses KBZ Bank, sample comment and the reference engagement counts',()=>{
 expect(DEFAULT_FACEBOOK_ENGAGEMENT).toMatchObject({commentName:'KBZ Bank',likes:'97',comments:'32',shares:'2',reactions:['like','love']});
 const ctx=context(),g=drawFacebookEngagement(ctx,0);
 const drawn=ctx.fillText.mock.calls.map(args=>args[0]);
 for(const label of ['View more comments','Author','KBZ Bank','97','32','2','3h','Like','Reply'])expect(drawn).toContain(label);
 expect(g.composerTop+110).toBeLessThan(g.height);
});
it('grows comments without overlapping reply actions or the emoji composer',()=>{
 const ctx=context(),short=engagementLayout(ctx,{commentText:'Sample comment'}),long=engagementLayout(ctx,{commentText:Array(20).fill('Long sample comment').join('\n')});
 expect(long.height).toBeGreaterThan(short.height);
 for(const g of [short,long]){expect(402+(g.lines.length-1)*62).toBeLessThan(g.bubbleTop+g.bubbleHeight);expect(g.replyY).toBeGreaterThan(g.bubbleTop+g.bubbleHeight);expect(g.composerTop).toBeGreaterThan(g.replyY)}
});
it('reports the expanded footer geometry without moving artwork click targets',()=>{
 const ctx=context(),target={getContext:()=>ctx},layout=FACEBOOK_LAYOUTS.find(l=>l.id==='more-square'),geo=layoutRects(layout),art={width:geo.width,height:geo.height};
 const getContext=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx);
 const g=renderFacebookPost(target,art,{...DEFAULT_FACEBOOK_ENGAGEMENT,name:'KBZ Bank',caption:'Sample caption'});getContext.mockRestore();
 expect(target.height).toBe(g.engagementTop+g.engagementHeight);expect(g.engagementHeight).toBeGreaterThan(210);
 const hits=artworkHitRegions(layout,g.height,g.artHeight,g.engagementHeight);
 expect(hits[0].top/100*g.height).toBeCloseTo(g.artTop);expect(hits.at(-1).top+hits.at(-1).height).toBeLessThanOrEqual(g.engagementTop/g.height*100+.001);
});
it('keeps all action icons and counts on a consistent baseline and spacing',async()=>{
 const {ENGAGEMENT_ACTIONS,REACTION_GROUP}=await import('./facebookEngagement');
 expect(ENGAGEMENT_ACTIONS.map(a=>a.countX-a.iconX)).toEqual([85,85,85]);
 const ctx=context();drawFacebookEngagement(ctx,0);
 const counts=ctx.fillText.mock.calls.filter(([text])=>['97','32','2'].includes(text));
 expect(counts.map(([,x,y])=>[x,y])).toEqual([[140,80],[355,80],[570,80]]);
 expect(REACTION_GROUP.right+REACTION_GROUP.radius).toBeLessThan(1200);
});
