const test=require('node:test'),assert=require('node:assert/strict'),cost=require('../utils/tokenValuation');
test('uses the server rate of 1800 tokens per USD and rejects invalid values',()=>{assert.equal(cost(1800),1);assert.equal(cost(3600),2);assert.equal(cost(900),.5);assert.equal(cost(150),.083333);for(const value of ['',null,-1,0,'wrong'])assert.throws(()=>cost(value));});
