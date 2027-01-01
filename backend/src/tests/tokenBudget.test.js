const test=require('node:test');const assert=require('node:assert/strict');const {checkBudget}=require('../services/tokenBudget');
test('rejects over-allocation but accepts exact remaining amount',()=>{assert.doesNotThrow(()=>checkBudget(600000,568940,0,31060));assert.throws(()=>checkBudget(600000,568940,0,31061),/31,060/);});
test('edits exclude previous usage and permit correcting legacy excess',()=>{assert.doesNotThrow(()=>checkBudget(600000,1068940,500000,1));assert.doesNotThrow(()=>checkBudget(600000,1068940,500000,400000));assert.throws(()=>checkBudget(600000,1068940,500000,500001),/exceeded/);});
test('missing purchase and invalid amounts cannot create usage',()=>{assert.throws(()=>checkBudget(0,0,0,1),/exceeded/);assert.throws(()=>checkBudget(600000,0,0,NaN),/greater/);});
