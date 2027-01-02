const test=require('node:test'),assert=require('node:assert/strict'),cost=require('../utils/tokenValuation');
test('uses the server rate of 1800 tokens per USD and rejects invalid values',()=>{assert.equal(cost(1800),1);assert.equal(cost(3600),2);assert.equal(cost(900),.5);assert.equal(cost(150),.083333);for(const value of ['',null,-1,0,'wrong'])assert.throws(()=>cost(value));});
test('create endpoint overrides a caller-supplied cost with the server calculation',async()=>{
 const controller=require('../controllers/tokenController');const budget=require('../services/tokenBudget');const original=budget.save;let saved;
 budget.save=async value=>{saved=value;return{...value,_id:'fixture'};};
 try{const res={status(){return this;},json(body){this.body=body;}};await controller.createTokenEntry({body:{businessUnit:'Bank',tokens:3600,cost:999},user:{_id:'user'}},res,error=>{throw error;});assert.equal(saved.cost,2);assert.equal(res.body.tokenEntry.cost,2);}
 finally{budget.save=original;}
});
