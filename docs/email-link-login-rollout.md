# Email link + authenticator rollout — prepared, not activated

The portal stays on Render. Its existing Admin identity service stays on Cloudflare. This is an authentication update, not the paused portal-host migration.

## Flow

An operator invites a known company account. A one-time sign-in email proves access to the account's email, then the existing authenticator proves the second factor. No public signup or automatic role promotion is added. New accounts enroll an authenticator only after proving their invitation email. Password values and encryption keys are not changed by the preparation.

Links expire in 15 minutes and are single-use. Raw credentials appear only in email and URL fragments; the browser removes fragments before rendering and requires an explicit Continue action before consumption. Servers store only hashes. Existing origin, CSRF, secure cookie, email-domain and rate-limit restrictions remain. Credential versions invalidate stale grants. Email proof issues only an MFA-pending challenge/session, never a full Portal session.

## Components

- Cloudflare: additive migration `004_email_sign_in.sql`, request/consume endpoints, fixed-origin staff-email bridge, Admin confirmation page and MFA handoff.
- Render: staff token model/controller, private email relay, invitation mode and passwordless login UI.
- Token Usage: independent automatic valuation at 1,800 tokens per USD, rounded to 6 decimal places in storage. The server ignores caller-supplied cost on token changes.

## Deployment gates

No production change was made by this preparation. Automatic approval review rejected the Cloudflare D1 mutation because the earlier portal migration was paused, and separately rejected a production token-feature push pending specific rollout approval.

After explicit approval for the existing Cloudflare authentication service update and Render release:
1. Apply only additive migration 004 to the existing Admin D1 database. Do not replace schema, keys, accounts or enrolled MFA secrets.
2. Deploy the auth Worker with `EMAIL_LINK_LOGIN` unset/false first; existing sign-in remains available during verification.
3. Deploy Render changes with `EMAIL_LINK_AVAILABLE=true` to show email-link sign-in while retaining the old API temporarily for rollback. Existing legacy sessions remain valid.
4. Test a real invited Admin email, explicit link consumption, authenticator verification and Portal reconnection. Test invited staff and new authenticator enrollment separately. The account owner completes email-link/TOTP steps; do not disclose them in chat.
5. Only after successful verification, set `EMAIL_LINK_LOGIN=true` in both Cloudflare Auth and Render. This stops password login/reset endpoints and passkey-first login. Account invitation uses sign-in email instead of setting a password.
6. Keep an authenticated Super Admin session and rollback configuration available through cutover. Do not delete credentials or re-encrypt authenticator secrets.

## Validation and limits

Frontend tests cover no-password UI, explicit link confirmation, MFA gating, token-fragment removal and token auto-cost. Backend tests cover pending sessions, invalid/replayed grants and credential/identity constraints. Worker route tests cover MFA-only handoff and replay. TypeScript checks, Worker dry-run bundle and frontend production build pass.

Live email delivery, remote D1 schema and authenticated passwordless sign-in are NOT verified or activated. Local route tests use model/database doubles; they are not a production authentication proof.
