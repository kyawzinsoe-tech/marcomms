import {it,expect} from 'vitest';
import {wrapMockupText} from '../utils/mockupText';
it('wraps English without losing words and keeps explicit line breaks',()=>{const lines=wrapMockupText('Hello world\nNext line',text=>text.length,8);expect(lines).toEqual(['Hello','world','Next','line'])});
it('retains Myanmar characters when wrapping a caption',()=>{const text='မြန်မာစာ စမ်းသပ်ပါ';expect(wrapMockupText(text,value=>value.length,8).join('').replace(/\s/g,'')).toBe(text.replace(/\s/g,''))});
