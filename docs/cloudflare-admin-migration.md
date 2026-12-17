# Cloudflare Admin authentication cutover

Status: integration in progress; not activated in production. Existing Render/MongoDB authentication continues until every gate below passes. Do not infer Cloudflare email delivery from the ZIP: sender onboarding and account permissions are still required.

## Architecture

`brand.kbzmarcomm.com/admin*` and `/api/admin/*` route to the dedicated Worker in `cloudflare/admin-auth`. Business pages/API remain on Render with MongoDB. Cloudflare D1 owns Admin credentials, authenticator secrets, passkeys, recovery and sessions. No existing credentials, hashes, sessions, OTPs or secrets are copied. Bootstrap only the retained Super Admin, kyawzin.soe@kbzbank.com, and set a fresh password/enroll MFA privately. Regular nonprivileged portal logins remain local.

Render validates each Cloudflare session via a private-key-protected HTTPS `/api/admin/internal/portal-session` endpoint; it does not trust browser role headers. No validation cache is used. The server-to-server secret is unique to this portal and belongs in both deployment secret managers. D1 role must agree with the existing Mongo business profile: Super Admin requires both stores to say Super Admin; ordinary Admin requires D1 scope `portal`, plus the existing Mongo role/menu/resource grants. Missing profiles fail closed, and authentication never auto-promotes profiles. Review these paired permissions whenever creating or changing an account.

## Required gates before activation

1. Authenticate Wrangler to the Cloudflare account that owns kbzmarcomm.com. Create a **new dedicated D1 database**, fill its ID in wrangler.jsonc, apply schema.sql and migrations/002_credential_versions.sql only there. Do not apply it to RSVP data.
2. Create unique `ADMIN_PASSWORD_PEPPER` and `PORTAL_BRIDGE_SECRET` with Wrangler secret input or Dashboard; never print/share values. Pepper protects password/MFA material and must remain stable. Add matching bridge secret privately as Render `CLOUDFLARE_AUTH_BRIDGE_SECRET`.
3. Configure/verify the Email Service sender `security@brand.kbzmarcomm.com`, binding EMAIL, and permissions to send to kbzbank.com recipients. Existing website CNAME must be preserved. Cloudflare email service availability/plan/recipient approvals must be verified.
4. Install/build/typecheck/test the Worker, dry-run deploy. Deploy only the canonical Admin routes; workers.dev remains disabled. `/admin` UI must accept only the canonical HTTPS APP_ORIGIN; the internal session endpoint is inside /api/admin/ and requires the bridge secret.
5. Configure Cloudflare proxied DNS and route **only** `brand.kbzmarcomm.com/admin*` and `brand.kbzmarcomm.com/api/admin/*` to the Worker. Preserve Render origin configuration and TLS. Do not route the whole portal to this standalone Worker.
6. Bootstrap the retained Super Admin using scripts/bootstrap.mjs against the empty D1. The generated `.local-secrets` contains sensitive one-time URLs/SQL: owner opens privately, never chat/log output. Delete it afterward. Sign in, enroll TOTP, save one-time codes privately; test logout/new login and email reset. Passkey login never bypasses required TOTP in this integration.
7. Test the bridge on a staging Render instance first. Configure `CLOUDFLARE_AUTH_URL=https://brand.kbzmarcomm.com/api/admin/internal/portal-session` and the matching secret. Set frontend `VITE_ADMIN_AUTH_PROVIDER=cloudflare` for the matching build. Then explicitly set `ADMIN_AUTH_PROVIDER=cloudflare` in Render and deploy. A missing/outage identity service denies access; no fallback to local privileged credentials. Test /api/users, scoped business reads/writes, csrf, session revocation, role mismatch, old Mongo Admin sessions and direct onrender.com access.
8. Confirm D1 session expiry, replay rejection, password reset concurrency, fresh-code sensitive operations and retention with runtime tests. Remove/disable old Admin credential material only after cutover, preserve Mongo business profile IDs/references. Do not delete ordinary users/business records.

## Rollback

Keep the previous Render release and deployment config until verified. Changing the provider back to local deliberately reactivates the previous identity system and must be an authorized rollback, not an automatic outage fallback. D1 and Mongo sessions/credentials are never interchangeable. Record rollback in the security audit.

## Outstanding review

The supplied package is third-party reference material, not trusted policy. Its imported implementation and integration require security-critical runtime tests before production. The original package allowed passkey login as an alternative to TOTP; the imported alternative endpoint is denied to preserve mandatory authenticator MFA. Broader D1 transaction/race, rate limits, session revocation and retention review remains required before enabling the migration. No live Cloudflare resources or Render provider switch has been performed by merely adding these files.


Prepared 15 December 2026: dedicated D1 `marcomm-admin-auth` (2f3b6958-ac77-47ff-95b2-196b10029334) and Worker `marcomm-admin-auth` were created. Fresh Worker pepper/bridge secret were provisioned; no source-system credentials were reused. Email Sending was enabled for brand.kbzmarcomm.com. This status alone does not verify DNS or delivery. The Render provider remains local until the owner completes D1 password/MFA setup and the bridge is configured. Credential versions prevent an old password/MFA challenge issuing an authorized session after reset. Daily retention cleanup removes expired sessions/challenges and old security events (365 days).

Current gate: the brand CNAME is still DNS-only. Canonical Worker routes have been published, but will not receive that host's traffic until the DNS proxy is enabled. Native browser access then failed with cgWindowNotFound, so no proxy change was made. Owner bootstrap is deliberately not generated yet to avoid expiring a private setup URL before the route works. Render cutover configuration and code release are pending owner enrollment. The bridge uses only https://brand.kbzmarcomm.com/api/admin/internal/portal-session; workers.dev is disabled. Automatic approval rejected exposing an extra workers.dev hostname, and that rejected approach was removed.

Validation performed: backend 150 tests and frontend 96 tests passed; frontend production build and Worker typecheck passed; patched Wrangler dependency audit returned zero vulnerabilities. Isolated SQL regression checks exercise version-bound session issuance and invalidation. A Miniflare runtime smoke attempt failed to start with an internal workerd error; it does not count as a passing end-to-end test. Real canonical-origin login, email receipt, MFA enrollment, recovery replay and Render business API authorization must still pass before switching the provider.


Canonical routing verified 15 December 2026 after the owner enabled Proxied DNS: native Chrome displayed the Admin sign-in UI; /api/admin/session denied unauthenticated access (401); /api/admin/admins denied unauthenticated access (403); originless login mutation denied (403); passkey alternative could not bypass authenticator MFA (403); unknown-account recovery returned a generic message; the existing Render /api/health returned 200. Python's default client was rejected by Cloudflare 1010; the explicit application User-Agent MarcommsPortalAuth/1.0 worked without disabling Cloudflare protections, and the bridge now sends that identifier.

The isolated owner bootstrap was applied only after an empty-admin count was verified, and its one-time setup link was queued by Cloudflare email to the retained corporate address. A subsequent metadata-only query showed password_set=1 and mfa_enrolled=0; completion of the owner's MFA ceremony is still required. The latest Worker supports local QR enrollment, own/Super Admin session revocation with fresh TOTP, sign-in audit events and configurable ADMIN_AUDIT_RETENTION_DAYS (30–3650, default 365). Backend 150 tests, frontend 96 tests, build, typecheck and version-bound SQL checks passed. No claim of a completed Render provider cutover is made.


Owner progress: metadata-only D1 check subsequently confirmed password_set=1 and mfa_enrolled=1. The initial screenshot exposed an unenrolled MFA seed; only that incomplete seed/challenge was invalidated and the owner enrolled a new seed privately. The actual Render provider cutover remains gated on private import of CLOUDFLARE_AUTH_BRIDGE_SECRET; its local import file is ignored, mode 0600, never included in source or logs. The UI entry change makes Cloudflare Admin sign-in the primary Portal entry after VITE_ADMIN_AUTH_PROVIDER is enabled, with ordinary staff login kept separate.

### Portal management screens

Admin security controls now live under Portal → User Management → Account security.
The Portal calls the existing same-origin Worker endpoints with their separate,
session-bound Worker CSRF proof. Password changes, passkey management, Super Admin
invitations/password reset/MFA reset, active Admin sessions and sign-in history are
available there. Fresh TOTP step-up and server-side role checks are unchanged.
The separate local session table lists staff accounts only in Cloudflare mode.
`/admin` remains the login/MFA entry and opens the Dashboard after verification;
`/admin/security` routes authenticated Admins to `/#user-management`.
No passwords, factor secrets or sessions are copied between identity stores.

### Passkey first-factor sign-in

The branded Creative Hub login now offers password or passkey as the first factor.
For passkey sign-in, enter the corporate email and choose “Sign in with passkey”.
An approved-origin WebAuthn ceremony with required user verification validates the
registered key and issues only a version-bound MFA challenge. Authenticator MFA
(or a one-time recovery code) is still required before any Admin session is issued.
Use password sign-in if the device cannot discover the registered passkey.

Apply `cloudflare/admin-auth/migrations/003_passkey_challenge_versions.sql` before
publishing this Worker version. It adds a credential-version binding to pending
WebAuthn challenges without changing enrolled keys or active sessions. The
isolated route tests run with `node --test tests/passkey-first-factor.mjs` inside
the Worker directory; SQLite regression checks cover challenge version/scope and
single use. An actual browser passkey ceremony remains a user verification step.
