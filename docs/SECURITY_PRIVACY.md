# Security, privacy and role permissions

Revision 2 includes receipts, finances and child/medicine records in Phase 1. This is a technical plan, not certification of legal compliance.

## Access matrix

| Resource/action | Owner | Helper |
| --- | --- | --- |
| Household, QR, grants and helper management | Own household manage | Own profile; no grant/invite powers |
| Chores and reviews | Household manage/review | Assigned work and own history; cannot approve own review |
| Expense details/receipt | Household read/review | Own claims/status only |
| Spending, pending household amount, chart | Owner only | Denied including aggregates/exports |
| Settlement/void | Owner only | Read own result; no approval/payment commands |
| Pantry | Household manage, including metadata, archives and grants | Explicit item/category view and update, with category-only permission to add and set initial stock |
| Shopping | Household manage | Assigned/permitted lines and authorized restock |
| Child profile | Manage | Minimum identity for assigned work |
| School/meal/medicine/general child notes | Manage/version/share | Only specifically shared records; assignment alone does not unlock whole child |
| Child event | Manage/assign | Current assigned occurrence and necessary shared instructions; task-related updates |
| Inbox/device settings | Own | Own |

No child accounts. General helper/manager permissions never automatically grant payroll access later. Operator support access is exceptional, time-limited and logged.

## Enforcement

Verify sessions and current membership. RLS on all exposed tables/private Storage, plus explicit grants/constraints for row/column/state changes. Deny cross-workspace FKs and object links. User-editable metadata never authorizes role. Secure/invoker views must not bypass policies. Privileged functions need restricted execution, fixed search path and caller checks.

Server-only credentials never enter public bundles. Direct Data API calls cannot bypass workflow rules. Protect cookie writes against CSRF where applicable, use narrow CORS and auth/upload/join rate limits. Redact access tokens, OTPs, QR links, contact details and file URLs.

Pantry creation checks the helper's active membership and exact household/category grant before looking up a retry. A retry also requires visibility of the active item. Revoking a category grant removes the access it supplied. Separate item grants still apply. Active item names remain unique across the household. A generic helper conflict hides the existing item's details, while success or failure can still reveal whether a name is taken.

QR grants helper membership and a restricted browser session, not an account the helper can sign in to elsewhere (ADR-028). One-use short expiry, IP-hashed attempt limits and in-person presentation reduce abuse; whoever holds a valid QR may redeem it first, and no phone verification binds it to a person. Owner visibility, immediate revocation and the Reconnect QR matter. The optional mobile number is contact information only: owners and the helper themself can read it, other helpers cannot, and it is never a login. [QR_ONBOARDING.md](QR_ONBOARDING.md).

## Web sessions and browser hardening

Browser-only web app (ADR-028). Owners hold a verified email session; helpers hold a server-minted session whose actor type is read only from server-set app metadata. Both sessions live in the browser's `localStorage`, so any script running on the app's origin could read them. That residual risk was accepted with these required controls:

- **Security headers on every app response**, set by the web host (exact values and verification steps: [OPERATIONS.md](OPERATIONS.md) "Web hosting requirements"): a strict `Content-Security-Policy` with `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'` and `connect-src` limited to the app and its Supabase project; `Referrer-Policy: no-referrer`; `X-Content-Type-Options: nosniff`; HSTS once HTTPS is confirmed. No host is chosen yet, so none of this is configured or verified on a live site.
- **No third-party scripts, analytics or embeds** on any page, including `/join` and `/auth/confirm`.
- **Tokens never linger in URLs.** `/join` takes `?t=` and `/auth/confirm` takes `?token_hash=`/`?code=` out of the address bar and history at once; the HTML also carries `<meta name="referrer" content="no-referrer">`. A scanned QR waits only in `sessionStorage` for that tab.
- **Email links need a tap.** Loading `/auth/confirm` never signs anyone in. The 6-digit emailed code is the primary owner sign-in; the link is a backup and the landing for email-change confirmation.
- **Dead sessions are dropped locally.** When the server refuses a session (`not_signed_in`, or `not_found` for a helper whose access was turned off or moved), the app signs out on this browser and clears cached data.
- **Short production token lifetime** (access token 15–30 minutes, refresh token rotation) so a revoked helper token is useless quickly even outside the app; revocation is already immediate on the server.
- **No service credentials in the bundle.** Only the public Supabase URL and publishable key are `EXPO_PUBLIC_*`; check each release export (see OPERATIONS.md).

If this residual risk becomes unacceptable, the alternative John declined for now is a same-origin HttpOnly-cookie backend.

## Private content

All completion photos, receipts and child/profile images are private. Download authorization follows parent-record permissions; paths alone do not authorize. Prefer short-lived access (five-minute signed link proposed) or authenticated proxy for stricter revocation. Remove metadata where feasible and validate actual image bytes/type/size. Reject active content such as SVG/HTML in image flow.

Never share a private receipt/child URL in push. Generic alerts open authenticated detail. Realtime events and aggregate caches must be role-scoped; filter before counting/pagination to prevent information leakage.

## Children and medicine

Minimize fields; optional name/photo/grade/school, no compulsory IDs/birthdates. Parent controls sensitive notes/sharing. Explicit task assignment grants minimum necessary information, not an entire medical/school profile. Helpers cannot edit medicine instructions or infer clinical decisions. Separate acknowledgment from verified administration. No child/medicine content in general AI retrieval by default, now or later.

Do not seed screenshot children's names or faces as actual client records. Keep development/testing synthetic. Sensitive access revocation must affect fresh requests and invalidate local caches; previously downloaded information cannot be retroactively erased from a person's knowledge.

## Retention and privacy process

Define retention by data class before real use. Proposed chore-image retention: 90 days after completion, subject to client agreement. Active references remain while needed. Receipts/financial audit and child/medicine records need separate purpose-based periods, correction/export/deletion process, dispute/legal-hold and backup-expiry rules. Do not apply chore-photo deletion automatically to receipts.

Explain collection, purposes, sharing, processors, retention and request contact in plain language; assess appropriate lawful bases, especially child/health records. A consent checkbox alone is not treated as compliance. See [SOURCES.md](SOURCES.md).

Future AI requires provider/data-use review, explicit feature settings, minimum necessary input and safe retention. No raw sensitive prompt payloads in general telemetry.

## Threat tests

Cross-household IDs; helper aggregate finance reads; other helper receipt URLs; shared child event revealing private medicine notes; stale grants after revocation; privilege mass assignment; forged review/payment actions; double settlement/restock; exposed push text; token replay; shared-device cache leak; later prompt injection.
