const {test}=require('node:test'),assert=require('node:assert/strict');
const {requireDataEntry}=require('../middleware/adminMiddleware');
const {canOpenMenu}=require('../utils/menuAccess');
test('all known non-viewer roles can enter subscription/token data even with older menu assignments',()=>{
 for(const role of ['super_admin','admin','head_brand','bank_design','pay_design','comms_design','procurement_officer']){
  let allowed=false;requireDataEntry({user:{role}},{status(){throw Error('denied')}},()=>allowed=true);assert.equal(allowed,true);
  assert.equal(canOpenMenu({role,assignedMenus:[]},'tokens'),true);assert.equal(canOpenMenu({role,assignedMenus:[]},'subscriptions'),true);
 }
});
test('viewer, unknown role and unauthenticated callers cannot write',()=>{
 for(const user of [{role:'viewer'},{role:'unknown'},null]){
  let status;requireDataEntry({user},{status(n){status=n;return this},json(){}},()=>assert.fail('write allowed'));
  assert.equal(status,user?403:401);
 }
});
