module.exports=function validateAuthConfig(){
 if(process.env.ADMIN_AUTH_PROVIDER==='cloudflare')require('../middleware/cloudflareAdmin').configuration();
 if(Buffer.from(process.env.ADMIN_MFA_ENCRYPTION_KEY||'','base64').length!==32)throw new Error('ADMIN_MFA_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
 if(process.env.NODE_ENV==='production'){
  const origins=String(process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim());
  if(!origins.length||origins.some(o=>{try{const u=new URL(o);return u.protocol!=='https:'||u.origin!==o;}catch{return true;}}))throw new Error('Configure explicit HTTPS ALLOWED_ORIGINS.');
 }
 if(process.env.PASSWORD_RESET_EMAIL_ENABLED==='true')require('../services/passwordResetEmail').configuration();
 if(process.env.AUDIT_RETENTION_DAYS && (!Number.isInteger(Number(process.env.AUDIT_RETENTION_DAYS)) || Number(process.env.AUDIT_RETENTION_DAYS)<30 || Number(process.env.AUDIT_RETENTION_DAYS)>3650))throw new Error('AUDIT_RETENTION_DAYS must be an integer from 30 to 3650.');
 if(!!process.env.WEBAUTHN_RP_ID!==!!process.env.WEBAUTHN_ORIGIN)throw new Error('Set both WebAuthn RP ID and origin, or neither.');
 if(process.env.WEBAUTHN_ORIGIN){const u=new URL(process.env.WEBAUTHN_ORIGIN);if(u.hostname!==process.env.WEBAUTHN_RP_ID||!['https:','http:'].includes(u.protocol)||(u.protocol==='http:'&&u.hostname!=='localhost'))throw new Error('Invalid WebAuthn origin/RP configuration.');}
};
