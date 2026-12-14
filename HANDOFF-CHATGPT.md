# KasambahAI — handoff for ChatGPT

## 2026-12-14 — QR production ingress deployed and verified

Hosted Supabase (`thgzhsxsicjttmkdguzw`) has all 12 migrations applied and `preview-invitation` / `redeem-invitation` v3 deployed with `INVITATION_PROXY_SECRET` provisioned and `INVITATION_TRUST_CF_CONNECTING_IP` unset. The Vercel same-origin invitation proxy (`api/invitations/[action].ts`, commit `c8e7fb3`) is live on `https://kasambahai.vercel.app` as production deployment `dpl_9EgLTBdsKcTSiLeY71Tc694mczEF` (`READY`). Production integration QA passed direct-endpoint HTTP 403 refusal, 11-request single-IP forged-header rate limiting (`200 not_found` x10, `429 too_many_attempts` on #11, single `preview_failed_ip` bucket), valid join preview, join redemption + `helper_qr` session binding, Reconnect QR (`rebind`) + old-session revocation, unknown/expired/used/replayed rejection, single-winner concurrent redemption, bound helper permissions/household isolation (including unbound-session blocking), and full disposable-fixture cleanup. Still open: second-IP rate-limit check (only one egress IP available), deploying `manage-helper-access` and `finalize-attachment`, hosted Auth template alignment and live Resend SMTP sign-in email delivery, interactive browser UI and real-phone camera QA, and M1–M12 acceptance. [Release report](output/vercel-deploy/production-qr-proxy-release-REPORT.md) · [Integration QA](output/release-readiness-qa/production-qr-proxy-integration-qa.md) · [Rollout](docs/OPERATIONS.md#production-qr-ingress-rollout)

## 2026-12-13 — Vercel production web deployment live (hosted backend incomplete)

- **Live web app:** deployed on Vercel (personal **Hobby** plan, free `*.vercel.app`, no custom domain) at `https://kasambahai.vercel.app` (the first address `https://project-k11e4.vercel.app` stays attached; deployment `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL`, `READY`, commit `864bda9232121215c7cc930df7e6bcde61043427` / `864bda9` on GitHub `SneacoAI/KasambahAI` `main`; dashboard URL `https://vercel.com/sneaco-ai/kasambahai`). Vercel Production env keys `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `EXPO_PUBLIC_APP_URL` are set (Production only; Preview unset), Node.js is `22.x`, and hosted Supabase Auth `site_url` are set to `https://kasambahai.vercel.app`, with `/auth/confirm` allowed on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app`. Evidence: `output/vercel-deploy/REPORT.md`.
- **Verified (unauthenticated web only):** 200 HTML on `/`, `/welcome`, `/sign-in`, `/join`, `/auth/confirm`; 308 HTTPS redirect; 404 on missing assets; all five security headers and `Cache-Control: no-cache`; 0 console/CSP errors in headless Chromium; no `service_role` key or `127.0.0.1:54321` in served bundles.
- **Incomplete production functions / unverified gaps:** no DB migrations or Edge Functions were deployed — **QR join, helper access management, and photo/receipt finalization are blocked in production** until all four Edge Functions are deployed with `APP_WEB_ORIGINS=https://kasambahai.vercel.app,https://project-k11e4.vercel.app` (keep `INVITATION_TRUST_CF_CONNECTING_IP` disabled/unset). Hosted DB migration completeness through `20261211000100_web_auth.sql` is unverified; hosted Auth templates/settings are not synced and no live email was sent via Resend SMTP, so **owner sign-in end-to-end is unverified**; authenticated web QA and device/phone QA have not run. Pushing to `main` triggers another Vercel production build. Details: [docs/OPERATIONS.md](docs/OPERATIONS.md#vercel).

## 2026-12-13 — Hosted Auth SMTP configured (update; later sections below may still say "stay local")

- The existing hosted Supabase project SneacoAI/KasambahAI (ap-south-1) now has Auth custom SMTP enabled with Resend: sender `KasambahAI <no-reply@ocpickleball.center>`, `smtp.resend.com`, port 465, username `resend`. The password is a send-only Resend API key scoped to John's `ocpickleball.center` domain; its value is not in the repository and must never be added.
- Configured and persisted, but not live-delivery-tested: no email was sent. Production OTP delivery still needs one controlled test email to an address John controls. Do not claim real sign-in works until that passes. Details: [docs/OPERATIONS.md](docs/OPERATIONS.md#hosted-auth-email-resend-smtp).

## 2026-11-28 — Owner Home “Needs attention” section

- Owner Home now lists everything waiting on the owner in one “Needs attention” section, showing only nonzero rows: reported chore problems (opens Chores › Today, which also keeps earlier open work), chores to review (Chores › Needs review), expenses to review with their pending total (Expenses › Pending) and chores still open from earlier days (Chores › Today). The earlier-days count leaves out blocked and needs-review chores so nothing is counted twice. When every source has loaded and is empty, it says nothing needs the owner.
- The Home hero now speaks only about today's chores; its review and problem buttons moved into the new section. Approved-but-unpaid expenses stay on the Expenses tile and screen, not in the section.
- Expenses accepts a `filter` route parameter (`all`, `pending`, `approved`, `paid`) in the same pattern as Chores: the linked filter applies on arrival and a tapped chip wins until Home sends a different one. Helper “My claims” keeps its default.
- Changed only `src/app/(owner)/home.tsx` and `src/features/expenses/ExpensesScreen.tsx`. No API, schema, permission or styling-system changes. Checked with `tsc --noEmit` and ESLint on both files (both clean); no tests added or run and no live app QA. Uncommitted.
- Review follow-up (same day): the problem, review and earlier-days counts now come from the owner's loaded chore list, the same rows Chores shows, instead of the all-time server summary. Problems on future chores open Upcoming (Today when any are today or earlier, with the upcoming number in the row text). For the owner only, chores older than the 30-day window that are still open (to do, blocked, waiting for review, sent back) are now also loaded, newest first, capped at 200 (`OLDER_OPEN_LIMIT`), so they stay in Home and Chores; the main window keeps its existing 500-row cap, and helper lists are unchanged. Chores and Expenses now keep the filter in the route (`router.setParams`), so a Home link always applies even after the owner picked another chip; “See all for today” sends `today` explicitly. Edited `home.tsx`, `chores.tsx`, `ExpensesScreen.tsx`, `src/features/chores/data.ts` and `src/lib/api.ts` (new client read on the same table and RLS; no backend change). `tsc --noEmit` and ESLint on those five files passed; no tests run, no live QA.

## Latest handoff — 2026-11-28 UI/UX revamp

This section is newer than everything below. For this revamp only, it supersedes the “design frozen”, “do not restyle” and “no redesign” statements (including sections 3 and 8). Palette, tokens and type in section 8 are unchanged, but its component descriptions predate the revamp. It also supersedes the 17 November statement that Docker was available: local Docker/Supabase stayed stopped on 2026-11-28, and earlier browser evidence does not verify the revised screens.

- **Approved by John:** Look A (token-identical Agos), 100% as the reference text size, and one horizontally scrolling Chores filter row. No further visual change is approved.
- **Built:** shared UI and Owner/Helper Home, Chores, chore forms and detail, Expenses, Pantry and Kids. No API, route, schema, auth, permission, token or business-rule change.
- **Copy fix approved by John:** the optional-photo subtitle now reads “A photo is optional. Tap here to add one.” Anti-Slop findings #1 (Owner Home heading hierarchy) and #3 (web hover styling) remain unapplied.
- **Revision:** uncommitted on `main` at `c613ce4`, alongside earlier uncommitted work that must be preserved. Not deployed.
- **Builder checks (Claude Opus):** `npm run check` passed after implementation and after review fixes (token sync, typecheck, lint, 80/80 domain tests); Expo web export succeeded; `/welcome` loaded with zero console and network errors.
- **QA (Gemini 3.8 Flash Medium):** horizontal filter-row scrolling and keyboard focus verified at mobile width on the standalone preview only.
- **Reviews:** final independent review says Ship, with six fixes confirmed and zero regressions. Anti-Slop audit found no blockers and three optional items.
- **After the copy fix:** only lint on the edited file and project typecheck ran; the other results above predate it.
- **Unverified:** signed-in production Expo/Supabase screens, real devices, 200% OS font scaling, screen readers and daylight legibility. Phase 1/M1–M12 remains unapproved.
- **Read next:** `docs/visual-research-brief.md` and `output/design-preview/` (preview, builder receipts, critiques, QA screenshot board, independent reviews, Anti-Slop audit).

## Latest verification — 17 November 2026

This section supersedes the stopped-Docker and pending child/chore statements below. Docker and the local web app were available for this pass. No reset, deployment, redesign or scope change.

Browser evidence now includes child note create/edit/share/revoke/remove, activity create/edit/helper-complete/owner-reopen/remove, child archive, chore custom-date validation/create/review/redo/resubmit/approve/skip/restore/reassign, revoked helper access, same-day definition editing, problem report/resolve, standard completion and archive. Account save/reload, inbox deep-link/read-all and QR create/manual-code/cancel also passed. See `docs/CRUD_VERIFICATION.md` for limits.

Fixed the chore API call to send the explicit household effective date promised by the UI; previously a same-day one-time edit failed because the server defaults to tomorrow. Kids forms now keep input on errors, display errors inside the sheet and guard overlapping commands. History says submission rather than photo for photo-free attempts; archive copy accurately describes which occurrences remain.

Checks: `npm run check` passed (tokens, typecheck, lint, 80 domain tests); command-validation database suite passed 2 tests with `KASAMBAHAI_SKIP_RESET=1`, including same-day edit preserving occurrence identity. New copy-only changes followed that check. No full fresh-database suite or phone/hosted/SMS verification in this pass. Remaining failure injection, individual Kids tab variants, QR redemption via UI and physical media capture are not signed off. Phase 1/M1–M12 remains unapproved.

## Latest CRUD evidence — 16 November

Expense create/correct/resubmit/approve/pay/void, helper submit/decline feedback, receipt upload, and child create/edit were exercised through the browser. Details are in `docs/CRUD_VERIFICATION.md`. Docker stopped again on the next continuation; web server restarted, developer asked to reopen Docker. Child notes/plans and chore exception clicks remain pending. Kids read-error states corrected; no deployment or reset.

## 16 November 2026 — CRUD continuation

See `docs/CRUD_VERIFICATION.md` (repository root relative) for the pantry clicks actually verified, four frontend files corrected, and remaining owner/helper flows. Docker Desktop is currently stopped; the developer was asked to start it. Do not equate typecheck/lint/domain tests with end-to-end verification. No reset, deployment or redesign.

## Current status — 15 November 2026 logic fixes

This section supersedes older planning/status statements below. Expo/React Native/TypeScript is implemented. All seven basic modules exist locally, with the approved Agos design frozen and the PHP 5,000 scope unchanged. Their existence does not establish M1–M12 release completion.

- Fixed malformed money/quantity parsing: incorrect comma grouping and embedded spaces/symbols are rejected instead of silently changing values. Client quantity maximum now matches the server (999999).
- Fixed all six chore mutation version checks to reject null expected versions; review requires the current submission and a non-null decision.
- Stock adjustment, shopping purchase, settlement, chore submission and issue retries now check persisted request details and actor identity. Stock retries also enforce current update permission.
- Added three forward migrations; applied locally without database reset. Existing demo data was retained; regression tests added synthetic records in test households.
- Verified this session: `npm run check` (tokens, typecheck, lint, 80 domain tests); 42 database tests across pantry, expenses, Kids, Home and command-validation. The command-validation test was rerun after chore retry changes. Final local security advisors returned no warnings/errors; migration history confirms all three migrations applied. Typecheck also passed after the final test additions.
- Not rerun: full foundation/media suite, web export, browser/device walkthrough, fresh database rebuild. No real SMS, hosted backend or real-phone evidence. No deployment or remote changes.
- Known scope gaps remain: pantry photos, child portraits and helper pantry creation permission. In-app reminders exist; push, orphan-upload cleanup, durable offline, payroll and AI remain absent. See `HANDOFF-CHATGPT.md` for earlier walkthrough gaps.

## Previous handoff (historical baseline)

Written 15 November 2026 (Asia/Manila) by the previous AI engineer (Claude). Last commit covered: `faa70c7` on `main`. Nothing has been pushed; there is no remote.

This file stands on its own. If you can read the repository, also read `AGENTS.md`, `MEMORY.md`, `memory/PROJECT_STATE.md`, `memory/HANDOFF.md` and `docs/project-brief.md`. Where an older file disagrees with this one, this one is newer.

In this file, **"the developer"** is the person you are working for. **"Owner"** and **"helper"** are the two roles inside the app.

---

## 1. Your role

You are the implementation engineer for KasambahAI, a mobile-first household-management app for Filipino homes that employ household helpers (kasambahay). The household owner sets chores, reviews expense claims, tracks the pantry and keeps notes about the children; each helper gets a restricted dashboard showing only their own work.

Repository: `D:\0Production\KasambahAI` (Windows 11, PowerShell and Git Bash). All code and official files live there, including the style tile.

## 2. Where things stand

All seven first-version modules are built and pass their tests **on the local stack only**:

| Module | State |
|---|---|
| Accounts, owner email sign-in, QR onboarding for helpers (web-only, ADR-028, 11 Dec 2026) | Built; unit checks and unauthenticated browser routes pass; fresh-database tests and authenticated browser flows on the new auth are not yet run |
| Owner Home (day summary, module tiles, activity, inbox) | Built, tested, walked through |
| Chores (recurring, photo proof, optional review, redo, skip, reassign) | Built, tested, walked through |
| Expenses and reimbursements (receipts, review, one settlement, void) | Built, tested, approve and pay walked through |
| Pantry and shopping list (exact quantities, sharing, restock) | Built, tested, update and restock walked through |
| Kids (profiles, School/Meals/Medicine/Notes, planned activities) | Built, tested, share and acknowledge walked through |
| Helper dashboard (Tasks, Claims, Pantry, Kids) | Built, tested, walked through |

Checks that pass as of `faa70c7`:

- `npm run typecheck`, `npm run lint`, `npx expo export --platform web`
- `npm test`: 78 domain tests
- `npm run test:db`: 88 database tests against local Supabase (authorization, isolation between households, transactions, idempotency)

**Not verified anywhere:** a real Android or iPhone, the camera and gallery pickers on a phone, QR scanning with a real camera, real SMS, a hosted backend, push notifications, screen readers, 320px width and large text.

**Built but never clicked in a browser** (their server rules are covered by database tests): expense claim with a receipt photo; send back, decline and void; archive a pantry item; "mark as bought only"; add a child; plan a new activity; reopen a finished activity; chore skip, restore, reassign and report-a-problem sheets; the expired-QR screen; account edit.

## 3. What the developer has decided

- **Stay local.** No hosted Supabase project and no SMS provider yet ("Not yet, keep local"). Do not create accounts, deploy, buy anything or send external messages without an explicit yes.
- **Design is approved and frozen.** "Further design updates will be done next time." Do not restyle, re-theme or re-layout unless asked. New screens reuse `src/ui` and the tokens.
- **Scope is fixed.** Do not add AI features, payroll, advanced cash-float accounting, durable offline sync, monetization or public store publication.
- **Work without asking for approval on routine local work.** If a credential or a device is missing, name the exact dependency and keep doing useful local work.
- **Never fake an integration.** Do not simulate a successful OTP, upload, payment or push delivery as if it were real.
- **Report honestly.** Record exactly what passed and what was not verified. Never claim a check ran without evidence.

What only the developer can provide, and what it unblocks:

| Needed | Unblocks |
|---|---|
| Hosted Supabase project | Running migrations and the Edge Function off the laptop |
| SMS provider for phone OTP | Real sign-in (today only local test numbers work) |
| An Android phone and/or iPhone | Camera, QR scan, permissions, push, backlog items P1-01 and P1-14 |

## 4. Stack

Expo SDK 58, React Native 0.88.1, React 19.3, TypeScript 6, expo-router 58, @tanstack/react-query 5, @supabase/supabase-js 2, vitest 5, Supabase CLI 3 (local stack in Docker), react-native-svg, react-native-qrcode-svg, expo-camera, expo-image-picker, expo-image-manipulator. Exact versions are pinned in `package.json`.

## 5. Running it

Docker Desktop must already be running. The developer starts Docker; do not start it yourself.

```bash
npm run db:start
```

```bash
npm run db:reset
```

```bash
npm run demo:seed
```

```bash
npm run web -- --port 8081
```

- `.env` holds the local API URL and publishable key (copy `.env.example`, fill from `npx supabase status`). It is git-ignored. Only public values go in `EXPO_PUBLIC_` variables.
- `npm run demo:seed` fills the local database with a made-up household, "Reyes Home", by calling the app's own commands.
- Since 11 December 2026 there is no phone or SMS sign-in (ADR-028). The demo owner is `carmen@demo.kasambahai.local`: request a sign-in code on `/sign-in` and read it in local Mailpit at `http://127.0.0.1:54324`. Helpers join by QR link or code from the owner's Helpers screen.
- **`npm run test:db` resets the database.** Re-run `db:reset` and `demo:seed` afterwards.
- Other scripts: `npm test`, `npm run typecheck`, `npm run lint`, `npm run tokens` (regenerates `src/theme/tokens.ts` from `docs/design-tokens.css`), `npm run check`.

## 6. Rules that must not be broken

Authorization and data:

- Authorization is enforced on the server and through database and storage policies. Hidden navigation is not security.
- API roles get `SELECT` only, through row-level security. **Every write is a `security definer` Postgres function** with `set search_path = ''`, and the actor always comes from `auth.uid()`. The client never sends its own role, actor or workspace as authority.
- Access is decided from verified identity, current memberships and explicit record grants. Helpers see their own claims and the pantry and child records explicitly shared with them; never household totals, other helpers' records, or all child notes.
- Service credentials stay out of the client.
- Money is integer centavos (bigint; the API returns totals as text). Never use floats for money.
- Pantry quantities are `numeric(12,3)`, carried as text and compared as thousandths in the client. Units are explicit and never converted.
- Records carry `row_version` for optimistic concurrency. Commands are idempotent (`app.idem_begin` / `app.idem_finish`, or a unique `(parent, idempotency_key)`).
- Recurring definitions are separate from individual occurrences and from submissions. Editing a plan never rewrites the past.
- History tables are append-only (`app.forbid_mutation` triggers).
- Photos and receipts are private: `create_upload_intent` → storage upload → Edge Function `finalize-attachment` (checks the file's real bytes) → `app.claim_attachments`.
- Errors are raised with `app.fail(status, code, detail)` and mapped to user copy in `src/domain/errors.ts`.

Product boundaries:

- QR is enrollment, not login.
- Chore review is off by default, per chore.
- Approving an expense is different from recording payment. "Paid" is a record, not a money transfer.
- Never infer attendance or salary deductions from chore activity. No ranking, tracking or biometrics.
- Medicine entries are the owner's own notes. A reminder can only be **acknowledged**; that is not a record that a dose was given. No medical advice, no dose calculation, no child login.
- Never put secrets, photos, contacts, receipts or sensitive child or payroll data in logs, fixtures or memory files. Use synthetic examples only.

## 7. Code map

```
src/app/            Routes (expo-router)
  index.tsx           Gate: sends each person to the right place
  welcome, phone, verify, join, join-confirm, setup, inactive
  (owner)/            Five tabs: home, chores, expenses, pantry, kids
  (helper)/           Four tabs: tasks, my-claims, my-pantry, my-kids
  chore/, occurrence/, expense/, pantry-item/, kids-event/, kids-plan/
  helpers, invite (QR), inbox, account
src/features/       Screen logic per module (chores, expenses, pantry, kids, home, auth, photos)
src/domain/         Pure rules: phone, dates, recurrence, chores, money, quantity, greeting, errors
src/lib/            api.ts (typed wrappers for every command), media.ts, session.tsx, supabase.ts
src/ui/             Shared components: core.tsx, forms.tsx, parts.tsx, TabBar.tsx
src/theme/          tokens.ts (generated, do not hand-edit) and index.ts
supabase/migrations/  Seven migrations: foundation, private media, chores, expenses, pantry, kids, home + reminders
supabase/functions/finalize-attachment/   Edge Function that verifies uploads
tests/domain/       78 tests      tests/db/   88 tests (helpers.ts builds test households)
scripts/seed-demo.mjs   Local demo household
docs/               Specifications, decisions (DECISIONS.md), backlog, design state
memory/             PROJECT_STATE.md, HANDOFF.md
```

Scheduled database jobs (pg_cron): `app.extend_occurrences`, `app.extend_child_events`, `app.send_reminders` (every 5 minutes; writes in-app notices only).

## 8. Design (frozen)

Direction "Agos" (ADR-021) on the white-and-aquamarine palette (ADR-020). The source of truth is `docs/design-tokens.css`; `style-tile.html` shows it. The record of every design reaction from the developer is the Log in `docs/project-brief.md`.

- Page white `#FFFFFF`, sunken surface `#EEF2F8`, ink `#101A2E`, muted ink `#4E5A6E`
- Primary fill aquamarine `#4CC9D6`, text on it `#062F3A`, primary text colour `#0B6B7A`
- Module tints: chores `#F4DFE0`, expenses `#FAE7C6`, pantry `#DDEBD4`, kids `#DAE6F4`
- Type: Bricolage Grotesque for display, Hanken Grotesk for body; sentence case
- Signature elements: full-width aquamarine hero with a progress ring, day timeline on a rail, floating dark pill tab bar, borderless tinted cards, pill buttons

History worth knowing: the first build was rejected as flat ("it lacks emotion… not up to date"). The developer chose Agos from three directions, then asked to "push it further", then approved.

The design workflow used so far lives in a separate folder, `D:\0Production\FrontEndEngineTemplate`. That folder holds the design engine only. **Never write project output there.**

## 9. Not built

By decision or for lack of access:

- Push delivery (the in-app inbox is the only channel)
- Pantry item photos and child portraits
- Saved expense drafts (the form holds a draft only while open); partial payments
- Helpers creating pantry items
- Monthly recurrence for Kids activities
- Linking a shopping purchase to an expense
- Language toggle (copy is English with some Filipino)

Known gaps:

- Uploads that are started but never attached are not cleaned up
- An unused QR code is not revoked when the owner leaves the invite screen (it expires in 10 minutes; at most five are open at once)
- Strings are not centralised
- The chore form does not move focus to the first invalid field

## 10. Suggested next work, in order

While still local:

1. Click through the flows listed as "never clicked" in section 2 and fix what breaks.
2. Check 320px width and large text sizes on every screen.
3. Clean up orphaned uploads on a schedule.
4. Revoke an unused QR code when the owner leaves the invite screen.
5. Centralise strings.

Once the developer provides a hosted project, an SMS provider and devices:

6. Backlog P1-01: real-device and delivery spike (camera, QR scan, permissions, real OTP).
7. Backlog P1-14: device QA against acceptance items M1–M12 in `docs/MVP.md`, pilot, handover. Phase 1 is complete only when M1–M12 have evidence.

## 11. Things that will trip you up

- **Two people in one browser need two origins**, because a browser keeps one session per origin: owner on `http://localhost:8081`, helper on `http://127.0.0.1:8081`.
- After Docker restarts, the Supabase edge runtime container exits. Run `npx supabase stop` then `npx supabase start`.
- Database test files must run one at a time (already set with `--no-file-parallelism`) or they hit the OTP rate limit.
- Do not run Prettier. There is no project config and it rewrites quote style across files.
- `src/theme/tokens.ts` is generated. Change `docs/design-tokens.css`, then run `npm run tokens`.
- Tabs come from `expo-router/js-tabs`. A custom tab bar receives `{ state, descriptors, navigateToTab, insets }`; there is no `navigation` prop.
- Route folders for detail screens are named `pantry-item/`, `kids-event/`, `kids-plan/` and helper tabs `my-claims`, `my-pantry`, `my-kids` to avoid clashing with the owner tabs.
- Household helpers calling an owner-only command get `owner_only` (403), not `not_found`.
- Local state right now: the demo household is loaded and has been changed by a manual walkthrough (one expense is paid, rice is at 5.25 kg, one note is shared, today's medicine reminder is acknowledged). Reset and re-seed for a clean start.

## 12. Records to keep up to date

After each piece of work: `memory/PROJECT_STATE.md` (what exists and what was verified), `memory/HANDOFF.md` (where work stopped), `docs/DECISIONS.md` (new ADRs), `CHANGELOG.md` (delivered work), and the Log and verification tables in `docs/project-brief.md` (every design reaction from the developer, positive ones too). Commit locally; do not push or deploy without being asked.

Note that the opening sections of `memory/PROJECT_STATE.md` and `MEMORY.md` date from October and early November 2026 and describe an earlier state (for example "platform pending selection"). The later, dated sections in those files and this handoff are current.
