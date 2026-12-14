# Admin security setup and rollout

Release f46cd86 was deployed to the existing production service on 14 December 2026. Production startup validated the MFA configuration, database connection, security indexes and retained Super Admin. HTTPS health, unauthenticated API denial, legacy Bearer rejection and missing-Origin denial were verified. A successful real-user MFA enrollment/sign-in and a hardware/browser passkey ceremony have NOT yet been verified; those require the account owner. The application now uses Express + MongoDB server-side sessions; there is no approved corporate identity provider configured in this repository. Email OTP is not an Admin authentication factor.

## Deployment configuration

Use Node 22 or later. Store secrets only in Render environment configuration (or the equivalent AWS secret/environment configuration). Never paste secret values into tickets, logs, documentation or chat.

Required names:
- `MONGODB_URI`: existing database connection, with least-privilege database credentials and TLS.
- `ADMIN_MFA_ENCRYPTION_KEY`: randomly generated 32-byte key, base64 encoded; protects TOTP seeds with AES-256-GCM. Back up securely. Changing it without a re-enrollment plan locks out enrolled accounts.
- `ALLOWED_ORIGINS`: exact comma-separated HTTPS origins, without trailing slashes, for every approved portal origin. Include the custom domain only after HTTPS is working. Development defaults to `http://localhost:5173`.
- `NODE_ENV=production`: enforces Secure `__Host-` cookies. Serve browser and API on the same origin. The existing Vite development proxy supports local development.

Optional names:
- `WEBAUTHN_RP_ID`: canonical hostname only (e.g. `brand.kbzmarcomm.com`).
- `WEBAUTHN_ORIGIN`: matching exact HTTPS origin. Both must be configured to enable passkeys; localhost HTTP is supported for development only. A passkey registered on one domain does not migrate automatically to another.
- `SESSION_IDLE_TIMEOUT_MINUTES`: default 30, minimum 5. Absolute session expiry is 8 hours, pending MFA expiry 10 minutes.
- `AUDIT_RETENTION_DAYS`: 30–3650, default 365. MongoDB TTL deletes expired audit records asynchronously through the expiresAt field. The policy is assigned when an event is created; existing records without expiry are backfilled at startup. Changing the policy does not automatically extend or shorten dates already assigned. Do not run syncIndexes blindly in production.

Existing asset-storage, subscription encryption and email environment variables remain required by those features. JWT secrets no longer authorize portal requests. All legacy Bearer sessions become invalid. Never enable a legacy-token fallback.

Initialize and verify MongoDB indexes on AdminSecurity (unique user), AuthAttempt (unique hash and TTL), Session (30-day cleanup) and AuditEvent (TTL). Ensure index-creation privileges or have the database operator apply indexes. Verify the reverse proxy sets client IP correctly: the app trusts one proxy hop; do not expose its origin outside the trusted proxy network.

## First Super Admin / operator recovery

Normal server startup no longer seeds identity/demo accounts. Public Admin registration is absent. Only an authenticated, MFA-verified Super Admin can create Admins or grant Admin roles in User Management. New passwords need at least 12 characters, maximum 72 UTF-8 bytes (bcrypt limit); bcrypt uses independent salts and cost 12. Legacy weak Admin passwords are refused even if their old bcrypt hash matches.

An authorized server operator can run `npm run admin:provision` in `backend`, with the following temporary environment names set through a secure operator session:
- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_NAME`
- `BOOTSTRAP_ADMIN_PASSWORD`

The command refuses subsequent provisioning once a Super Admin exists. For identity-verified recovery only, set `ADMIN_RECOVERY_ACK=IDENTITY_VERIFIED`; resetting MFA additionally requires `ADMIN_RESET_MFA=IDENTITY_VERIFIED`. This command revokes all target sessions. It must never be exposed as an HTTP endpoint. Remove temporary provisioning/recovery variables afterward. Never use another system's passwords, hashes, factors, or session credentials.

The retained Super Admin for the requested account cleanup is `kyawzin.soe@kbzbank.com`. Do not delete the retained account. Do not reset its password or MFA without a separate identity-verified recovery need.

## Enrollment and recovery experience

Sign in with the account password. Privileged users (including business/design managers and approval grants) must enroll or verify authenticator TOTP before any protected API is available. Scan the locally rendered QR or manually enter the setup key, then enter a current code. TOTP seeds are encrypted server-side; no remote QR service is used. Used TOTP time steps cannot be replayed, including concurrent requests.

Ten random 128-bit recovery codes are shown once. Only SHA-256 hashes are stored. A recovery code replaces the unavailable authenticator only after password verification and is atomically deleted after one use. Store codes offline. Replacing codes requires a fresh authenticator/recovery proof and invalidates the previous set. If both factors and recovery codes are lost, perform identity-verified operator recovery; email OTP is not a substitute.

Open **Account security · MFA, passkeys and sessions** in the authenticated portal to replace recovery codes, enroll/remove/test passkeys, and revoke own sessions. Passkeys require user verification and one-time server challenges. They are additional verification in this policy: they never replace the mandatory authenticator/recovery step or silently log a user in. Enrollment/removal requires a fresh authenticator/recovery proof. Super Admin can revoke other users' sessions through the existing session-management page.

## Authorization and data handling

All business API mounts have a global session/MFA gate plus existing route/controller role, menu and business-unit/resource checks. New routes must retain explicit operation and resource-scope checks; passing authentication is not a permission grant. Unknown roles are denied. Admin identity creation/management and cross-user session revocation require Super Admin. Full backup export/import/reset now require Super Admin. Role/identity updates revoke existing sessions immediately. Existing scoped record deletion controls remain in place.

Opaque session IDs are stored only in HttpOnly, Secure, SameSite=Strict, host-only cookies in production; MongoDB stores hashes. Sessions rotate after password and MFA steps. Every mutation validates an explicit Origin, rejects cross-site requests, and authenticated mutations require a session-bound CSRF header. Frontend stores display-profile data only; it never stores session tokens. A stolen display profile cannot authorize any API request.

MongoDB-backed fixed-window IP/account buckets and a short delay protect password, TOTP, recovery and passkey attempts. Raw account/IP identifiers are hashed in rate-limit storage; authentication errors are generic. Session rows expire from storage after 30 days. Account deletion deletes sessions and MFA/passkey credentials; project records are retained. Record deletion controls remain role/scope restricted. Set audit retention according to the organization's approved policy; platform log retention/backups must be configured separately. The official CSV, properties Excel/PDF and executive print flows request server authorization and record EXPORT_AUTHORIZED before download/print. They retain the existing scoped data reads. Browser-side generation cannot prove a file was saved or prevent a reader from copying data already disclosed to them. Full backup export is restricted to Super Admin.

Audit events include authentication, MFA/passkey changes, permission changes, session revocation and sensitive API operations. Metadata redacts factor material and unnecessary email fields. Server errors log type/code only. Do not add raw request bodies or credential payloads to logging.

## Required pre-production verification

1. Back up database; review the MongoDB major-version update in staging with real database connectivity/index initialization. Unit tests use isolated mocks, not production data.
2. Configure encryption key, approved origins, Node runtime and TLS; apply database indexes. Existing weak privileged passwords must be rotated through the authorized operator process before enrollment.
3. Verify first Super Admin password + TOTP enrollment, save recovery codes, logout, new sign-in and recovery-code reuse rejection. Verify protected APIs remain blocked before MFA.
4. Verify browser cookie flags, CSRF/origin denial, idle/absolute expiry, revoked sessions, role promotion/demotion and cross-user/business-unit denial.
5. Test a real passkey registration/removal ceremony on the configured canonical HTTPS domain. Verify it never bypasses TOTP.
6. Configure platform audit-log retention and backup deletion, and identity-verification procedures for operator recovery. Pin/rotate deployment secrets using the platform controls.

Library references: [OTPAuth](https://hectorm.github.io/otpauth/), [SimpleWebAuthn server](https://simplewebauthn.dev/docs/packages/server), [SimpleWebAuthn browser](https://simplewebauthn.dev/docs/packages/browser/).

## Authorized old-Admin cleanup

The operator command `node scripts/cleanupAdmins.js` previews only account counts; add `--apply` to atomically delete accounts with role `admin` or `super_admin` except the retained Super Admin. It deletes their sessions and MFA/passkey credentials and writes an audit event in the same MongoDB transaction. It refuses to run if the retained account is absent or not Super Admin. It requires a transaction-capable MongoDB deployment and the correct production connection configured by an authorized operator. It does not delete business project records or ordinary user accounts. This local workspace has no database connection configured, so creating the command is not evidence that live accounts were deleted.

Live account cleanup was separately verified through the existing portal UI on 14 December 2026: six old Admin accounts were removed; the roster showed seven remaining users, one Super Admin (the retained account), and zero Admins. The security implementation was subsequently deployed as release f46cd86. UI account cleanup alone does not verify a successful MFA enrollment or passkey ceremony.


Deployment preflight now initializes the four security models' indexes explicitly before accepting traffic. It preserves the existing timestamp index, adds an expiresAt TTL index, and backfills expiry dates without requiring collMod or broader database privileges. It also checks that the retained Super Admin exists. A failure stops the new process before listening. Production autoIndex is disabled to prevent an index-options race. This preflight does not reset any password or MFA.


Production verification (14 December 2026): Render deployment dep-dcfq5g6tlv9c73eeiua0 reached live with source f46cd86. The startup security preflight succeeded. Public HTTPS health returned 200; unauthenticated /api/auth/state and /api/users returned 401, including a request carrying a dummy legacy Bearer value; an empty sign-in request returned a generic 401; a sign-in mutation without Origin returned 403. Protected responses used no-store. No error/critical runtime log entries were returned in the immediate post-live query. The account owner must still complete and verify MFA enrollment and keep recovery codes privately.

## Private operator password reset on Render Free

The sign-in screen now has **Reset password**. This flow only resets the existing retained Super Admin; it does not create accounts, issue a login session, disable MFA, or delete passkeys/recovery codes. MongoDB transactions must be supported. The permanent grant hash prevents reuse across restarts. Password updates increment a credential version so even a concurrently issued session using the previous password cannot authorize.

An authorized Render workspace owner must set these service environment variables privately:

- `ADMIN_PASSWORD_RESET_EMAIL`: the retained Super Admin email.
- `ADMIN_PASSWORD_RESET_TOKEN`: use Render's **Generate** control to create a new random secret (at least 128 bits; 32 characters minimum). Never send this value or a password in chat, URLs, documentation or logs.
- `ADMIN_PASSWORD_RESET_EXPIRES_AT`: an ISO UTC timestamp within the next 24 hours (prefer two hours).

Save and deploy the environment configuration. Privately copy the generated code into the portal's Reset password form and choose/confirm a new password of at least 12 characters, at most 72 UTF-8 bytes. The code is accepted once; invalid/expired/used codes fail generically. On success, all prior sessions are revoked atomically and the browser cookie is cleared. Sign in normally and complete existing MFA or first enrollment. Remove the three temporary environment variables after success. Lost MFA requires the separate identity-verified operator recovery procedure; password reset deliberately preserves MFA.

The recovery form has no email delivery dependency. Deployment of the form alone does not mean a recovery grant has been configured or that a live password has changed.

## Work Email reset links

Sign-in → **Reset password** → Work Email → **Send reset link**. Eligible existing privileged accounts receive a 256-bit random credential in a URL fragment on the configured canonical origin. The link opens the new-password form directly. Opening/scanning the link never consumes it; only an explicit password confirmation POST does. It expires after 15 minutes, works once, and is bound to the account's credential version. Passwords retain the 12-character/72-byte policy. Successful reset atomically deletes the grant, changes the bcrypt hash, increments credential version and revokes all sessions, including pending MFA sessions. Existing authenticators, passkeys and recovery codes remain intact. No session or MFA verification is granted by the link.

MongoDB stores only token hashes, account IDs, version and expiry. A unique per-account document enforces a 60-second cooldown; issuance is capped at three emails per account per UTC hour, with the existing IP/account request limits as well. Account lookup/email work runs after the same generic 202 response to avoid account enumeration. Delivery failures invalidate the matching link and record an audit failure without provider content. A process restart between acknowledgment and delivery may lose that email attempt; the user can request again after cooldown. This is not a durable email queue. SMTP/provider acceptance does not prove inbox delivery.

Server-only configuration (set privately in Render; never put key values in chat/source):

- `PASSWORD_RESET_EMAIL_ENABLED=true` only after configuring the sender/provider. Default is disabled; unavailable configuration yields the same global 503 for every address.
- `PASSWORD_RESET_ORIGIN=https://brand.kbzmarcomm.com` must exactly match an explicit HTTPS `ALLOWED_ORIGINS` entry; request Host headers never control reset URLs.
- `AUTH_EMAIL_FROM`: a provider-verified sender address. Falls back to `REMINDER_FROM_EMAIL`.
- `AUTH_EMAIL_PROVIDER=ses` reuses the installed AWS SES SDK, default AWS credential provider chain and `AWS_REGION` (default us-east-1). Render needs authorized runtime credentials; use least privilege `ses:SendEmail` restricted to the verified sender. An AWS role available in an older Lambda deployment is not proof that Render has credentials. SES sandbox requires eligible verified recipients as well.
- Alternatively `AUTH_EMAIL_PROVIDER=resend`, `RESEND_API_KEY` with sending-only access restricted to the verified sending domain. Outbound HTTPS is used; no SMTP ports are needed. Disable click tracking for authentication emails in the provider. The app never logs response bodies, links, API keys or credentials.

The browser removes the URL fragment immediately and keeps the reset credential in memory only. Pages use no-referrer. Do not add analytics/session replay that collects URL fragments, input contents or network request bodies on authentication screens. Providers necessarily receive the destination and email content to deliver the message; configure their retention and access accordingly.

Verification: tests cover generic request responses before lookup, disabled/misconfigured providers, token hashing, account/version binding, expiry, stale/replayed grants, transactional consumption/password/session revocation, MFA preservation, safe provider errors, fragment removal and direct-link UI. Real delivery and an actual owner password change still require a configured provider and a private owner ceremony; do not report them complete based only on mocked tests or deployment health.
