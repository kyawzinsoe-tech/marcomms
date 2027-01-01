import {it,expect} from 'vitest';
import {tokenLedger,normalizeReportScope} from './tokenLedger';
it('reconciles by tool account and flags excess without capping usage',()=>{const subs=[{product:'KBZ Bank',email:'bank@example.com',initialTokens:600000}];const entries=[{account:'BANK@example.com',tokens:1068940},{account:'creative@example.com',businessUnit:'Bank & Pay',tokens:241100}];expect(tokenLedger(subs,entries,'Bank')).toEqual([{account:'bank@example.com',unit:'Bank',purchased:600000,used:1068940,remaining:0,overage:468940}]);});
it('does not render click events as report scope',()=>{expect(normalizeReportScope({_reactName:'onClick'})).toBe('All');expect(normalizeReportScope('Bank')).toBe('Bank');});
