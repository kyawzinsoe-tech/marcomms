# Marcomm Portal Admin Auth

Cloudflare Worker + D1 source package extracted and adapted from the RSVP Admin system. It includes a small admin UI and server routes. It is a handoff for integration; no live portal or database has been changed.

## Included

- Corporate email and password sign-in, then TOTP or a registered passkey
- First sign-in authenticator enrollment and one-time recovery codes
- Password change, email reset request, and Super Admin reset links
- Super Admin account creation, role and scope fields, and MFA reset
- Session revocation on password reset, idle and absolute session limits, rate limiting, audit records, and sign-in history
- Origin checks, secure HttpOnly cookies, WebAuthn origin binding, and optional Cloudflare Turnstile

The password reset link expires in 30 minutes and is single-use. Password reset retains MFA. If the authenticator is lost, use a saved recovery code or ask another Super Admin to reset MFA. A fresh authenticator code is required for account creation and resets.

## Setup

1. Install Node.js 22 or later and run `npm install` and `npm run build` in this folder.
2. Create a separate D1 database with `npx wrangler d1 create marcomm-admin-auth`. Put its name and ID in `wrangler.jsonc`.
3. Set `APP_ORIGIN` and `ADMIN_WEBAUTHN_ALLOWED_ORIGINS` to the same exact HTTPS portal origin, without a trailing slash. Set `ADMIN_EMAIL_DOMAIN` to your corporate domain and `ADMIN_EMAIL_FROM` to your configured email sender. Configure the Cloudflare EMAIL binding and sender permissions. Email delivery may be limited by your Cloudflare plan or recipient configuration.
4. Apply the schema to the new database: `npx wrangler d1 execute marcomm-admin-auth --remote --file=schema.sql` (use your actual database name).
5. Set a unique, random secret with `openssl rand -base64 48 | npx wrangler secret put ADMIN_PASSWORD_PEPPER`. Keep it stable and private: it protects password hashes and encrypted MFA secrets. Plan key rotation before changing it.
6. Configure the Worker on the portal's HTTPS origin and deploy only after reviewing the integration. The included `npm run deploy` publishes the Worker. Configure the Worker route or custom domain in Cloudflare as appropriate.
7. Bootstrap the first Super Admin on the empty database:
   - `node scripts/bootstrap.mjs admin@example.com https://portal.example.com` (replace both values).
   - Apply `npx wrangler d1 execute marcomm-admin-auth --remote --file=.local-secrets/bootstrap.sql`.
   - Open the URL in `.local-secrets/setup-url.txt` privately within 30 minutes. Set a password, sign in, and enroll an authenticator.
   - Delete `.local-secrets` after setup. Do not share the URL or commit these files.

## Using it in an existing portal

The included UI lives under `/admin` and `/admin/assets/`; API paths are `/api/admin/*`. For an existing site, route only these paths to the auth Worker, or merge the route modules into the portal's Worker. Keep the rest of the portal on its existing handler. The Worker rejects other origins; its UI and API must share the configured HTTPS origin. Passkeys must be enrolled again on the portal hostname.

For protected portal operations, put the authorization check on the server. When merging into the same Worker, import `requireAdmin` from `src/lib/rsvp-server.ts`, bind its `DB` to the auth database, and check the returned role and scope for each operation. Example:

```ts
const admin = await requireAdmin(request);
if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 });
if (admin.role !== 'super_admin' && admin.scope !== 'campaigns')
  return Response.json({ error: 'Forbidden' }, { status: 403 });
```

Scopes are strings in this package; define the allowed values and permissions in the portal before enabling access. If using separate Workers, provide a trusted server-to-server authorization mechanism. Never trust roles sent by the browser. The bundled UI is a starting point and can be replaced by the portal's UI.

## Optional Turnstile

Set `TURNSTILE_ENFORCE=true`, configure `TURNSTILE_SITE_KEY` as a variable and `TURNSTILE_SECRET_KEY` as a Worker secret. Register the portal hostname in Turnstile. The sign-in UI renders the widget and the server checks the action and hostname.

## Operations

- Forgot password returns the same message for existing and unknown accounts. The link goes to the registered email.
- Super Admin can create an account or send a reset link in Admin accounts. A failed email leaves the account in place; retry after the one-minute cooldown.
- Reset links are passed in the URL fragment and removed from the address bar when opened.
- Session idle timeout is 30 minutes; absolute timeout is 8 hours. The portal can call `POST /api/admin/session` on user activity to refresh the idle timer.
- Configure retention and cleanup for expired challenges, tokens, sessions, rate-limit rows, and audit records. Review permissions, email delivery, rate limits, and recovery procedures before production use.
- This schema is for a new database. Do not apply it blindly to an existing portal database; plan a migration or separate binding.
