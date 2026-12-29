# Agency Brand Identity access

The Portal stays on Render. Employee accounts and existing employee authentication are unchanged. External agencies use separate AgencyAccount and AgencySession collections and a separate HttpOnly cookie. Agencies are not Portal users and cannot use the non-viewer employee data-entry permissions.

## Links
- Bank: `/agency/bank`
- Pay: `/agency/pay`
- Super Admin management: `/agency/manage`, also linked from Brand Identity.

## Provisioning
A signed-in Super Admin creates an account with agency name, named contact email, one allowed brand and expiry (within one year). The management screen returns a single-use setup link once; send it privately to that named contact using the company's approved channel. The Portal automatically submits the setup invitation to the existing authenticated Cloudflare email bridge. It records provider acceptance separately from delivery. Failed submissions remain visible and the one-time link is available as a fallback. Reissuing a setup link also resends the invitation. The contact sets their own password (12+ characters), then signs in at the assigned brand link. Never send credentials in this repository or a ZIP.

Setup links expire in 72 hours. Reissuing a setup link invalidates the prior link and existing agency sessions. Disable revokes access immediately. Agency access expires on the selected date at 00:00 UTC. An expired/disabled account cannot authenticate. Sessions expire after at most 8 hours, or the account expiry, and idle sessions expire after 30 minutes.

## Enforcement
Only published, non-archived resources of the assigned brand are listed, previewed or downloaded. Brand query parameters cannot change the account assignment; known resource IDs do not bypass checks. Colours are scoped as well. Agency access is read-only. Agency cookies are not accepted by employee or management endpoints. Management requires an authenticated Super Admin with the Portal's existing MFA and CSRF controls.

Brand catalogue/preview/colour endpoints now require sign-in, including the old Brand Identity URLs. Previously published public previews may already have been downloaded; authentication cannot retract existing copies.

## Validation
Local HTTP/model tests cover setup replay protection, password hashing, brand-bound login, separate cookies, both brand scopes, cross-brand ID/query denial, expiry/disabled accounts, CSRF and Portal management isolation. Live unauthenticated endpoint checks are performed after deployment. Real agency provisioning and signed-in production download verification require actual agency contact details and account-owner setup; no fictional external accounts are created.

Email provider acceptance is not proof of inbox delivery. Do not claim successful email delivery until the named recipient confirms receipt or provider delivery logs confirm it. Existing duplicate contact rows are not automatically deleted; the administrator must choose which one to disable. New contact creation checks existing emails and uses an email-derived unique document ID to prevent concurrent duplicates without relying on a legacy email index.

## Delete and restore
Delete requires Super Admin and a confirmation dialog. It is recoverable: the account is marked deleted/inactive, its credential version is incremented, setup links are removed and current sessions are revoked. Deleted accounts are hidden by default; Show deleted accounts offers Restore. Restoring preserves the original enabled/disabled state but never restores old sessions or one-time setup links. No existing accounts are automatically deleted.

## Full Brand Identity page
Agency login now redirects to the existing `/brand/identity?brand=kbz_bank` or `/brand/identity?brand=kbz_pay` page. Its Introduction, Logo, Typography, Colours, Imagery, Layout, Templates and Guidelines layout is reused. The agency session locks the brand selector, exposes downloads for assigned-brand published resources, hides employee-only Gift Sets and Portal/admin controls, and supports agency sign-out. Changing the brand query in the address bar returns the agency to its assigned brand. Existing server-side resource, preview and colour scoping remains authoritative.
