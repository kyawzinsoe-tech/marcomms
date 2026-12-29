import {it,expect} from 'vitest';
import {tokenCost} from './tokenValuation';
it('values 1800 tokens as one USD and updates fractional totals',()=>{expect(tokenCost(1800)).toBe(1);expect(tokenCost(3600)).toBe(2);expect(tokenCost(900)).toBe(.5);expect(tokenCost('')).toBe('');expect(tokenCost(150)).toBe(.083333);});
