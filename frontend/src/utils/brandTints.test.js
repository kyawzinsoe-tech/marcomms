import {it,expect} from 'vitest';
import {tintHex} from './brandTints';
it('mixes the stored HEX with white at the requested strength without changing its original',()=>{
 expect(tintHex('#005BAA',100)).toBe('#005BAA');expect(tintHex('#005BAA',80)).toBe('#337CBB');expect(tintHex('#005BAA',20)).toBe('#CCDEEE');expect(tintHex('#303030',20)).toBe('#D6D6D6');expect(tintHex('#000000',0)).toBe('#FFFFFF');expect(tintHex('#FFFFFF',20)).toBe('#FFFFFF');
});
it('does not generate colours from invalid values',()=>{expect(tintHex('blue',80)).toBeNull();expect(tintHex('#005BAA',120)).toBeNull();});
