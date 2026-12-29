import {it,expect} from 'vitest';
import {tokenTeamSummary} from './tokenTeamSummary';
it('keeps joint projects separate so team columns sum to the actual total',()=>{
 const report=tokenTeamSummary([{businessUnit:'Bank',tokens:100,cost:1},{businessUnit:'Pay',tokens:200,cost:2},{businessUnit:'Creative',tokens:300,cost:3},{businessUnit:'Bank & Pay',tokens:400,cost:4},{tokens:50,cost:.5},{businessUnit:'Pay',tokens:999,archived:true}]);
 expect(report.Bank.tokens).toBe(100);expect(report.Joint.tokens).toBe(400);expect(report.Other.tokens).toBe(50);expect(Object.values(report).reduce((n,r)=>n+r.tokens,0)).toBe(1050);
});
