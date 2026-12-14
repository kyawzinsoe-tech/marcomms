const crypto = require('crypto');
const OTPAuth = require('otpauth');
const cookieName = () => process.env.NODE_ENV === 'production' ? '__Host-marcomms' : 'marcomms_session';
const digest = value => crypto.createHash('sha256').update(String(value)).digest('hex');
const random = () => crypto.randomBytes(32).toString('base64url');
const privileged = user => ['super_admin','admin','head_brand','bank_design','pay_design','comms_design','procurement_officer'].includes(user?.role) || ['head','deputy_head','manager'].includes(user?.jobLevel) || !!user?.canAssignDesignWork || !!user?.productionApprover || ['Creative Head','Art Director'].includes(user?.designApprovalRole) || !!user?.menuAccess?.length;
function tokenFrom(req) {
  const cookies = String(req.headers.cookie || '').split(';').map(v=>v.trim().split('='));
  const values = cookies.filter(([key])=>key===cookieName());
  return values.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(values[0][1]) ? values[0][1] : null;
}
function setCookie(res, token, maxAge) { res.cookie(cookieName(), token, { httpOnly:true, secure:process.env.NODE_ENV==='production', sameSite:'strict', path:'/', maxAge }); }
function key() { const value=Buffer.from(process.env.ADMIN_MFA_ENCRYPTION_KEY || '', 'base64'); if(value.length!==32) throw new Error('Admin MFA encryption is not configured.'); return value; }
function encrypt(value) { const iv=crypto.randomBytes(12), cipher=crypto.createCipheriv('aes-256-gcm',key(),iv); const data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]); return [iv,cipher.getAuthTag(),data].map(b=>b.toString('base64url')).join('.'); }
function decrypt(value) { const [iv,tag,data]=value.split('.').map(b=>Buffer.from(b,'base64url'));const cipher=crypto.createDecipheriv('aes-256-gcm',key(),iv);cipher.setAuthTag(tag);return Buffer.concat([cipher.update(data),cipher.final()]).toString('utf8'); }
function totp(secret, label='Admin') { return new OTPAuth.TOTP({issuer:'Marcomms',label,algorithm:'SHA1',digits:6,period:30,secret:OTPAuth.Secret.fromBase32(secret)}); }
function validStep(secret, code, last=-1, timestamp=Date.now()) { if(!/^\d{6}$/.test(String(code)))return null;const delta=totp(secret).validate({token:String(code),window:1,timestamp});if(delta===null)return null;const step=Math.floor(timestamp/30000)+delta;return step>last?step:null; }
function recoveryCodes() { const codes=Array.from({length:10},()=>crypto.randomBytes(16).toString('hex'));return {codes,hashes:codes.map(digest)}; }
function strongPassword(value) { return typeof value==='string' && value.length>=12 && Buffer.byteLength(value)<=72; }
module.exports={cookieName,digest,random,privileged,tokenFrom,setCookie,encrypt,decrypt,totp,validStep,recoveryCodes,strongPassword};
