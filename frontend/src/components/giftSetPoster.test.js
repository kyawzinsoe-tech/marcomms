import {it,expect} from 'vitest';
import {parseGiftSetItems,formatGiftSetPrice,GIFT_SET_SAMPLE} from './giftSetPoster';
it('parses editable sample contents and quantities, including Myanmar numerals',()=>{expect(parseGiftSetItems(GIFT_SET_SAMPLE.items).reduce((n,item)=>n+item.quantity,0)).toBe(4);expect(parseGiftSetItems('Notebook × ၂\nPen x 3')).toEqual([{name:'Notebook',quantity:2},{name:'Pen',quantity:3}])});
it('rejects invalid item counts and prices',()=>{expect(()=>parseGiftSetItems('')).toThrow();expect(()=>parseGiftSetItems('Pen × 0')).toThrow();expect(()=>parseGiftSetItems(Array(9).fill('Item × 1').join('\n'))).toThrow();expect(()=>formatGiftSetPrice('-1')).toThrow();expect(()=>formatGiftSetPrice('Infinity')).toThrow();expect(formatGiftSetPrice('45000')).toBe('MMK 45,000')});
