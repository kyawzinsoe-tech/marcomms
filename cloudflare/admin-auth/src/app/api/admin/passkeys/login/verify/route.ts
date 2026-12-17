import type {AuthenticationResponseJSON} from '@simplewebauthn/server';
import {getDb} from '@/db';
import {readJsonRecord} from '@/lib/json-request';
import {normalizeEmail,enforceRateLimit,audit} from '@/lib/rsvp-server';
import {readAdminWebAuthnChallenge,consumeAdminWebAuthnChallenge,getAdminWebAuthnConfig,legacyAdminWebAuthnRpId,publicKeyFromStorage,isCredentialResponse,verifyAdminPasskeyAuthentication,clearAdminWebAuthnCookie} from '@/lib/admin-webauthn';
import {issueAdminMfaChallenge,adminMfaChallengeCookie} from '@/lib/admin-mfa';
const fail=async()=>{await audit('anonymous','admin.sign_in.failed','authentication',undefined,'Passkey sign-in details were not verified.');return Response.json({error:'Unable to verify sign-in details. Use your password or try again.'},{status:401,headers:{'Cache-Control':'no-store'}});};
export async function POST(request:Request){
 const parsed=await readJsonRecord(request);if(!parsed.ok)return parsed.response;
 const email=normalizeEmail(parsed.value.email),credential=parsed.value.credential;
 if(await enforceRateLimit(request,'admin-passkey-verify-ip','all',100)||await enforceRateLimit(request,'admin-passkey-verify',email||'invalid',5))return Response.json({error:'Too many attempts. Try again later.'},{status:429});
 if(!isCredentialResponse(credential))return fail();
 const challenge=await readAdminWebAuthnChallenge(request,email,'login');if(!challenge)return fail();
 let rpId:string;try{({rpId}=getAdminWebAuthnConfig(request));}catch{return fail();}
 const row=await getDb().prepare(`SELECT p.id,p.public_key AS publicKey,p.signature_counter AS counter FROM admin_passkeys p JOIN admins a ON a.email=p.email
 WHERE p.email=? AND p.credential_id=? AND (p.rp_id=? OR (p.rp_id IS NULL AND ?=?)) AND a.active=1 AND a.auth_version=? AND a.mfa_enabled_at IS NOT NULL AND a.mfa_secret_encrypted IS NOT NULL`)
 .bind(email,credential.id,rpId,rpId,legacyAdminWebAuthnRpId(),challenge.authVersion).first<{id:number;publicKey:string;counter:number}>();
 if(!row)return fail();
 let result;try{result=await verifyAdminPasskeyAuthentication(request,credential as unknown as AuthenticationResponseJSON,challenge.challenge,{id:credential.id as string,publicKey:publicKeyFromStorage(row.publicKey),counter:row.counter});}catch{return fail();}
 if(!result.verified||!await consumeAdminWebAuthnChallenge(request,email,'login'))return fail();
 const changed=await getDb().prepare(`UPDATE admin_passkeys SET signature_counter=?,last_used_at=? WHERE id=? AND email=? AND signature_counter=? AND EXISTS(SELECT 1 FROM admins WHERE email=? AND active=1 AND auth_version=? AND mfa_enabled_at IS NOT NULL)`)
 .bind(result.authenticationInfo.newCounter,Date.now(),row.id,email,row.counter,email,challenge.authVersion).run();
 if(changed.meta.changes!==1)return fail();
 // Passkey completes only the first factor. Never issue an Admin session here.
 const mfa=await issueAdminMfaChallenge(email,'login',challenge.authVersion);
 await audit(email,'admin.passkey.first_factor','admin',email,'Passkey verified; authenticator MFA remains required.');
 const headers=new Headers({'Cache-Control':'no-store'});headers.append('Set-Cookie',clearAdminWebAuthnCookie());headers.append('Set-Cookie',adminMfaChallengeCookie(mfa));
 return Response.json({mfaRequired:true},{headers});
}
