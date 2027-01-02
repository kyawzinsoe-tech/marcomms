import {it,expect} from 'vitest';
import {KBZPAY_SLOTS,imagePlacement} from '../utils/kbzPayMockup';
it('uses requested banner export sizes and matched preview aspect ratios',()=>{expect(KBZPAY_SLOTS[0]).toMatchObject({width:1010,height:300});for(const slot of KBZPAY_SLOTS.slice(1))expect(slot).toMatchObject({width:456,height:240});for(const slot of KBZPAY_SLOTS)expect(Math.abs(slot.w/slot.h-slot.width/slot.height)).toBeLessThan(.01)});
it('centre crops fill and preserves the full image with contain',()=>{expect(imagePlacement(100,100,1000,300,'cover')).toEqual({x:0,y:-350,width:1000,height:1000});expect(imagePlacement(100,100,1000,300,'contain')).toEqual({x:350,y:0,width:300,height:300})});

it('keeps both Hot Offers on exactly the same grid',()=>{const [a,b]=KBZPAY_SLOTS.slice(1);expect([a.y,a.w,a.h]).toEqual([b.y,b.w,b.h]);expect(a.w/a.h).toBeCloseTo(456/240,10)});

it('keeps Hot Offer cards inside the container bottom edge',()=>{for(const slot of KBZPAY_SLOTS.slice(1))expect(slot.y+slot.h).toBeLessThanOrEqual(1181)});
