const {test,afterEach,mock}=require('node:test'),assert=require('node:assert/strict');
const Link=require('../models/EmailSignIn'),User=require('../models/User'),Security=require('../models/AdminSecurity'),Session=require('../models/Session');
const controller=require('../controllers/emailSignInController');
const S=require('../utils/adminSecurity');
afterEach(()=>mock.restoreAll());
const response=()=>({code:200,status(n){this.code=n;return this;},json(body){this.body=body;return this;},cookie(){}});
test('email proof creates only an MFA-pending session, not full access',async()=>{
 let issued;
 mock.method(Link,'findOneAndDelete',async()=>({_id:'507f1f77bcf86cd799439011',credentialVersion:2}));
 mock.method(User,'findById',async()=>({_id:'507f1f77bcf86cd799439011',email:'fixture@kbzbank.com',role:'viewer',credentialVersion:2}));mock.method(User,'updateOne',async()=>({modifiedCount:1}));mock.method(Security,'findOne',async()=>({enabled:true}));mock.method(Session,'create',async body=>{issued=body;});
 const res=response();await controller.consume({body:{token:'A'.repeat(43)},get(){return 'test';}},res,error=>{throw error;});
 assert.equal(res.body.mfaRequired,true);assert.equal(res.body.enrollmentRequired,false);assert.equal(issued.phase,'pending');assert.equal(issued.mfaVerifiedAt,undefined);assert.ok(res.body.csrfToken);
});
test('expired or consumed email links never create a session',async()=>{
 mock.method(Link,'findOneAndDelete',async()=>null);mock.method(Session,'create',()=>assert.fail('must not create session'));
 const res=response();await controller.consume({body:{token:'A'.repeat(43)}},res,error=>{throw error;});assert.equal(res.code,400);
});
test('stale credential version and Admin identities cannot use a staff email token',async()=>{
 mock.method(Link,'findOneAndDelete',async()=>({_id:'one',credentialVersion:1}));mock.method(User,'findById',async()=>({_id:'one',role:'admin',credentialVersion:1}));mock.method(Session,'create',()=>assert.fail('must not create session'));
 const res=response();await controller.consume({body:{token:'A'.repeat(43)}},res,error=>{throw error;});assert.equal(res.code,400);
});
