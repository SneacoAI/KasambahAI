# Durable project memory

## 2026-12-14 — Same-origin ingress for production QR invitations

The approved design uses Vercel's overwrite-protected client IP and a private proxy credential (`INVITATION_PROXY_SECRET`) checked by both invitation functions (`preview-invitation`, `redeem-invitation` v3 on `thgzhsxsicjttmkdguzw`). Keep the hosted Cloudflare header trust flag (`INVITATION_TRUST_CF_CONNECTING_IP`) unset. Provisioned and deployed on 14 December 2026 from commit `c8e7fb3` as Vercel Production `dpl_9EgLTBdsKcTSiLeY71Tc694mczEF` (`READY` at `https://kasambahai.vercel.app`). Production integration QA passed direct-endpoint 403 refusal, 11-request single-IP forged-header rate limiting (`200` x10, `429` on #11, single bucket), valid preview/join/reconnect, expired/used/unknown rejection, single-winner concurrent redemption, bound helper isolation (including unbound-session blocking), and full disposable-fixture cleanup. Still open: second-IP rate-limit check, `manage-helper-access` and `finalize-attachment` deployment, live Resend SMTP sign-in email test, interactive browser/real-phone QA, and M1–M12 acceptance. [ADR-028](docs/DECISIONS.md#adr-028--browser-only-web-app-with-email-owners-and-accountless-qr-helpers-11-december-2026) · [Rollout](docs/OPERATIONS.md#production-qr-ingress-rollout) · [Integration QA](output/release-readiness-qa/production-qr-proxy-integration-qa.md)

## 2026-12-13 — Vercel Hobby production web deployment live (John; backend incomplete)

John chose Vercel on the personal **Hobby** plan for a personal project, using the free Vercel-provided `*.vercel.app` URL with no custom domain (superseding the 11 December note that no hosting provider was chosen; re-check plan eligibility before any commercial client use). On 13 December 2026, commit `864bda9` on GitHub `SneacoAI/KasambahAI` `main` was deployed to Vercel project `kasambahai` (ID `prj_iGqdS4Zy0P6f5Cu4vKRJaijoIqQa`, dashboard `https://vercel.com/sneaco-ai/kasambahai`) at public app URL `https://kasambahai.vercel.app` (the first address `https://project-k11e4.vercel.app` stays attached; deployment `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL`, `READY`, Node `22.x`; Production env keys `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_APP_URL` set, Preview unset; hosted Supabase Auth `site_url` set to `https://kasambahai.vercel.app`, with `/auth/confirm` allowed on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app`). Pushing to `main` triggers another production build. Hosted backend remains incomplete: no DB migrations or Edge Functions were deployed (QR join, helper access management, and photo finalization are blocked until all four Edge Functions are deployed; keep QR trust disabled/unset), hosted migration completeness, Auth templates/settings, live sign-in email delivery, and authenticated/device QA remain unverified. Details: [Operations](docs/OPERATIONS.md#vercel) and `output/vercel-deploy/REPORT.md`.

## 2026-12-13 — Resend SMTP for hosted Auth email (John)

John set up Supabase Auth custom SMTP with Resend on the existing hosted project SneacoAI/KasambahAI (ap-south-1), sending as `KasambahAI <no-reply@ocpickleball.center>` from John's own Resend domain `ocpickleball.center`. The SMTP password is a send-only Resend API key scoped to that domain; never write its value into the repository, docs or chat records. Status: configured, settings persisted, not live-delivery-tested; production OTP delivery still needs one controlled test email. Details: [Operations](docs/OPERATIONS.md#hosted-auth-email-resend-smtp).

## 2026-12-11 — Browser-only web app with email owners and accountless QR helpers (John)

John approved the web-auth change brief (ADR-028): the product is a browser-only web app with no SMS and no native or app-store scope. Owners sign in with a 6-digit code sent by email (John chose the code as primary on 13 December 2026); the same email keeps a secondary tap-to-confirm link. Helpers have no user-facing account: they open the owner's HTTPS QR link with the phone camera (or type the code), enter a name with optional role and mobile number, and get a restricted server-minted session; the mobile number is contact information only. A one-use Reconnect QR from the owner restores a helper whose browser lost its session or whose access was restored. John chose the static SPA with the session in browser storage, with strict host security headers and CSP, over an HttpOnly-cookie backend; the hosting provider is not chosen and must not be assumed. Hosted provisioning, deployment and production migrations are not authorized.

## 2026-11-30 — Katuwang Daylight replaces the Calm-pass visuals (John)

John found the Calm pass empty, dull and wasteful of space and authorized a whole-app, asset-led redesign with original art and modest motion, keeping the Katuwang Seal. Applied as ADR-027: sunlit canvas with white hairline cards, one deep-teal hero per dashboard, purposeful module colours, original household illustrations by purpose (`src/ui/art.tsx`), Reanimated press and first-mount motion with reduced-motion fallbacks. The Calm pass's non-visual rules still hold (docked labelled tab bar, one outline icon family, Hanken Grotesk only, words for every status, 48/56 tap floors, sideways Chores filters, pantry status top right). People are shown as monograms, never drawn faces. No video on first run.

Same day, John chose Neon's Tahanan Cutout illustration pack over Sol's; `src/ui/art.tsx` imports `src/ui/household-illustrations.neon-compare.tsx` and Sol's pack stays as an untouched baseline. The Welcome scene (A01) is Neon's people-free Sunlit Doorway & Entryway Nook.

## 2026-11-30 — Katuwang Seal brand mark (John)

John approved logo Concept C, the Katuwang Seal; the production kit is in `assets/branding/` (ADR-026). It appears only on the launcher icon, splash, web favicon, the Welcome lockup and the start loader, never on signed-in screens and never animated. Use `BrandLockup`/`BrandSeal` from `src/ui/brand.tsx` rather than images or retyped text. Unslop runs as light polish only on this frozen Calm-pass UI.


## 2026-11-29 — Calm pass decisions (John)

John asked for a grounded, conventional bottom bar (no floating), one coherent light palette with dark only for emphasis, a much shorter Home hero, one readable type family, one functional icon style, pantry status at the row's top right, tighter date tiles and a compact, square-ish, lightly tinted Add chore button. He praised the household object illustrations from the asset-led style tile; keep them as decoration. Applied as ADR-025. The reusable UX judgement prompt is `C:/Users/johnk/.agents/prompts/ux-design-judgement.md`.

## 2026-11-28 — Helper pantry creation decision

John approved an owner-managed create flag on a helper's pantry category grant. It authorizes setting initial stock. Later quantity adjustments and shopping restock require update permission. A category grant covers existing and future items. Household-wide active-name uniqueness remains, with a generic helper conflict and the acknowledged residual name-availability inference. The backend and frontend are implemented under ADR-024.

`npm run check` passed all 80 domain tests. The original disposable pantry DB suite passed 18/18 and the follow-up passed 19/19 with the create-versus-revoke regression. Desktop Expo web QA passed with verified browser tooling. The owner archived the sole synthetic item and removed its newly created category grant in the UI, preserving audit history. Independent review returned Ship with no must-fix findings. Migration `20261128000100` is applied to shared local development Supabase. Physical-device QA is pending.

## 2026-11-28 — Owner Home “Needs attention” section

- Owner Home now lists everything waiting on the owner in one “Needs attention” section, showing only nonzero rows: reported chore problems (opens Chores › Today, which also keeps earlier open work), chores to review (Chores › Needs review), expenses to review with their pending total (Expenses › Pending) and chores still open from earlier days (Chores › Today). The earlier-days count leaves out blocked and needs-review chores so nothing is counted twice. When every source has loaded and is empty, it says nothing needs the owner.
- The Home hero now speaks only about today's chores; its review and problem buttons moved into the new section. Approved-but-unpaid expenses stay on the Expenses tile and screen, not in the section.
- Expenses accepts a `filter` route parameter (`all`, `pending`, `approved`, `paid`) in the same pattern as Chores: the linked filter applies on arrival and a tapped chip wins until Home sends a different one. Helper “My claims” keeps its default.
- Changed only `src/app/(owner)/home.tsx` and `src/features/expenses/ExpensesScreen.tsx`. No API, schema, permission or styling-system changes. Checked with `tsc --noEmit` and ESLint on both files (both clean); no tests added or run and no live app QA. Uncommitted.
- Review follow-up (same day): the problem, review and earlier-days counts now come from the owner's loaded chore list, the same rows Chores shows, instead of the all-time server summary. Problems on future chores open Upcoming (Today when any are today or earlier, with the upcoming number in the row text). For the owner only, chores older than the 30-day window that are still open (to do, blocked, waiting for review, sent back) are now also loaded, newest first, capped at 200 (`OLDER_OPEN_LIMIT`), so they stay in Home and Chores; the main window keeps its existing 500-row cap, and helper lists are unchanged. Chores and Expenses now keep the filter in the route (`router.setParams`), so a Home link always applies even after the owner picked another chip; “See all for today” sends `today` explicitly. Edited `home.tsx`, `chores.tsx`, `ExpensesScreen.tsx`, `src/features/chores/data.ts` and `src/lib/api.ts` (new client read on the same table and RLS; no backend change). `tsc --noEmit` and ESLint on those five files passed; no tests run, no live QA.

## 2026-11-28 — approved UI/UX revamp

This section supersedes older “design frozen”, “do not restyle” and “no redesign” notes only for the revamp below. No further visual change is approved.

- John approved Look A (token-identical Agos), 100% as the reference text size, and one horizontally scrolling Chores filter row. Existing tokens, ADR-020 and ADR-021 still apply.
- Implemented across shared UI and Owner/Helper Home, Chores, chore forms and detail, Expenses, Pantry and Kids. No API, route, schema, auth, permission, token or business-rule change.
- Optional-photo subtitle, as John approved: “A photo is optional. Tap here to add one.” Anti-Slop findings #1 and #3 remain unapplied.
- Signed-in production screens, devices, 200% OS font scaling, screen readers and daylight legibility are unverified. Evidence and limits: [current state](memory/PROJECT_STATE.md).

## 17 November 2026 — CRUD verification contract

The chore editor explicitly applies changes from the household’s current date; the server still validates it and preserves ineligible/history occurrences. Do not rely on the RPC’s tomorrow default for this screen. Browser verification is tracked separately from automated tests in `docs/CRUD_VERIFICATION.md`. Most main flows have now been clicked locally; phone, hosted integration and exhaustive error-path coverage remain outstanding.

## Current status — 15 November 2026 logic fixes

This section supersedes older planning/status statements below. Expo/React Native/TypeScript is implemented. All seven basic modules exist locally, with the approved Agos design frozen and the PHP 5,000 scope unchanged. Their existence does not establish M1–M12 release completion.

- Fixed malformed money/quantity parsing: incorrect comma grouping and embedded spaces/symbols are rejected instead of silently changing values. Client quantity maximum now matches the server (999999).
- Fixed all six chore mutation version checks to reject null expected versions; review requires the current submission and a non-null decision.
- Stock adjustment, shopping purchase, settlement, chore submission and issue retries now check persisted request details and actor identity. Stock retries also enforce current update permission.
- Added three forward migrations; applied locally without database reset. Existing demo data was retained; regression tests added synthetic records in test households.
- Verified this session: `npm run check` (tokens, typecheck, lint, 80 domain tests); 42 database tests across pantry, expenses, Kids, Home and command-validation. The command-validation test was rerun after chore retry changes. Final local security advisors returned no warnings/errors; migration history confirms all three migrations applied. Typecheck also passed after the final test additions.
- Not rerun: full foundation/media suite, web export, browser/device walkthrough, fresh database rebuild. No real SMS, hosted backend or real-phone evidence. No deployment or remote changes.
- Known scope gaps remain: pantry photos, child portraits and helper pantry creation permission. In-app reminders exist; push, orphan-upload cleanup, durable offline, payroll and AI remain absent. See `HANDOFF-CHATGPT.md` for earlier walkthrough gaps.

## Historical record (superseded where inconsistent)

Updated 10 October 2026, Asia/Manila. Revision 2.

## User direction

- Product name KasambahAI; original pain is daily household reminding.
- Helpers scan owner's QR, enter name/mobile, reach own dashboard and appear on owner list.
- User supplied a six-screen visual reference and asked to analyze it carefully, add requested features to the offer and revise affected Markdown.
- **First delivery now includes Home, Chores, Expenses/Reimbursements, Pantry/Shopping, Kids and restricted Helper Account**, plus QR/recurrence/photos/reminders.
- Include all five Kids tabs as basic records: Schedule, School, Meals, Medicine, Notes.
- User reduced the offer to PHP 5,000 on 10 October 2026; no signatures or invented provider/company. Payment schedule, deadline, support, devices/access and service costs remain unspecified.
- No app monetization features. The price is a client development quotation.
- Advanced petty-cash balances/payroll remain later; AI remains deferred.
- User considers future Google Play/Apple App Store release.

## Defaults and boundaries

Phase 1 full reference; Phase 2 reliability/routines; Phase 3 advanced float; Phase 4 payroll; Phase 5 AI entry; Phase 6 AI review/reporting.

Latest recommendation is Expo/React Native/TypeScript with Supabase; not explicitly selected or implemented. Original PWA-only default is superseded.

Phone OTP and expiring one-use QR are technical defaults; the user explicitly required scan/name/number/dashboard. No separate owner join approval.

Per-chore review defaults off. Enabled tasks become Needs Review, then owner approval/redo. No universal approval inferred.

Basic receipt submission/approval/payment records and manual stock/child data are now included. No automatic receipt extraction, payment transfer or stock deduction.

Helpers see own claim amounts/status and record-scoped stock/child instructions, never household totals or other helpers' accounts. Medicine is owner-entered notes/reminders only.

Camera/gallery allowed. Screenshot names/faces/dates/counts are examples, not real data. Task history, child events, attendance, cash and payroll stay separate.

Public store release, durable offline syncing, advanced float and payroll remain outside the first offer.

## Continuity

[Current state](memory/PROJECT_STATE.md), [handoff](memory/HANDOFF.md), [reference analysis](docs/REFERENCE_ANALYSIS.md), [decisions](docs/DECISIONS.md). Store no private household data or secrets here.
