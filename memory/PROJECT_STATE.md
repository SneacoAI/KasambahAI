# Current project state

## 2026-12-14 — Same-origin QR ingress deployed and verified on production

- The browser uses the Vercel invitation proxy (`api/invitations/[action].ts`) on hosted builds, forwarding a canonical Vercel client IP and `INVITATION_PROXY_SECRET` to `preview-invitation` and `redeem-invitation` v3 on `thgzhsxsicjttmkdguzw` (`INVITATION_TRUST_CF_CONNECTING_IP` unset). Both functions reject direct unauthenticated calls with HTTP 403 before reading the IP or calling Postgres. The existing Postgres rate-limit buckets, CSP and loopback CLI fixture are preserved.
- Deployed from commit `c8e7fb3` as Vercel Production `dpl_9EgLTBdsKcTSiLeY71Tc694mczEF` (`READY` at `https://kasambahai.vercel.app`, `https://project-k11e4.vercel.app`). Pre-release `npm run check` (272 domain tests), web export, `npm run qa:scanner` (14 checks), and release smoke checks passed. [Release report](../output/vercel-deploy/production-qr-proxy-release-REPORT.md)
- Production integration QA passed on `https://kasambahai.vercel.app`: direct unauthenticated POSTs to both Supabase function hosts returned HTTP 403 `invalid_request` with 0 bucket impact; 11 sequential preview requests rotating forged IP headers (`X-Vercel-Forwarded-For`, `X-Forwarded-For`, `X-Real-IP`, `X-Invitation-Client-IP`) returned HTTP 200 `not_found` for 1–10 and HTTP 429 `too_many_attempts` for 11 inside one `preview_failed_ip` bucket; disposable fixtures verified valid join preview, join redemption and `helper_qr` session binding, Reconnect QR (`rebind`) and old-session revocation, unknown/expired/used/replayed rejection, single-winner concurrent redemption, and bound helper permissions/household isolation (including blocking an unbound second Auth session), with full cleanup verified back to exact baseline counts. [Integration QA](../output/release-readiness-qa/production-qr-proxy-integration-qa.md)
- Remaining gaps: second-IP rate-limit check (only one egress IP available), `manage-helper-access` and `finalize-attachment` deployment, hosted Auth templates and live Resend SMTP sign-in email delivery, interactive authenticated browser UI and real-phone camera QA, and M1–M12 acceptance. [Rollout](../docs/OPERATIONS.md#production-qr-ingress-rollout)

## 2026-12-14 — Production QR functions deployed with joining blocked by ingress

- Hosted Supabase `thgzhsxsicjttmkdguzw` already had all 12 migrations through `20261211000100_web_auth.sql`. The dry run found no pending migrations. The QR task deployed `preview-invitation` and `redeem-invitation` and configured both production web origins. [Deployment receipt](../output/release-readiness-qa/production-qr-backend.md)
- Live HTTPS checks confirmed CORS on both origins and HTTP 503 `temporarily_unavailable` from both functions with `INVITATION_TRUST_CF_CONNECTING_IP` unset. The hosted ingress gate still blocks token verification, redemption and a live helper session. The prior production scanner smoke covers camera interaction only. [QR ingress release gate](../docs/OPERATIONS.md#web-hosting-requirements-hosting-neutral)

## 2026-12-13 — Production smoke QA of the /join scanner passed

- This supersedes the "camera was not tapped" and "no recorded result here yet" notes in the release entry below.
- Interactive production smoke QA passed (Gemini 4 Hydrogen Medium, headless Chromium; receipt `C:/Users/johnk/AppData/Roaming/orca/agy-sessions/0a73ae46094577f523dbad695ce2f4e2/brain/73880add-0655-4079-9d52-e531b8d4f5c1/prod-smoke-qa-report.md`). Target: `https://kasambahai.vercel.app/join`, deployment `dpl_DYWL5gWV3JABbSKmMmka3HZACPqc` built from `dc71e14`. No users, codes, invites, emails, or Supabase/Vercel settings were touched.
  - At 390x844, 320x640 and 1280x800: HTTP 200 under the production CSP; 0 console errors, page errors, failed requests, HTTP >= 400 responses or CSP violations; no horizontal overflow; no camera on load; **Scan QR code** and the manual household code fallback visible. Typing a code enabled Continue; nothing was submitted.
  - Fake-camera smoke on the live site (injected canvas stream, no QR payload): `getUserMedia` was called only after the tap, once, video only with the rear camera preferred; the inline video and **Stop camera** appeared; Stop camera removed the video and restored **Scan QR code**.
  - Without a camera grant, headless Chromium's real `NotAllowedError` path showed the blocked-camera message, **Try the camera again** and the manual code field.
- Not verified: QR decode or redemption on production, any real phone camera (iPhone Safari, Android Chrome, native `BarcodeDetector`, in-app WebViews), and whole-app flows. QR redemption stays unavailable until hosted Edge Functions and migrations are deployed and verified.
- A docs-only commit after `dc71e14` also produced a `READY` production deployment, `dpl_D1y38k2QM6xbanMCzjaAK1NQHndA`, with the same app code; the QA above ran against `dpl_DYWL5gWV3JABbSKmMmka3HZACPqc`.

## 2026-12-13 — QR scanner released to Vercel production

- Committed and pushed to GitHub `SneacoAI/KasambahAI` `main` as `dc71e145192b738dd3ee4044c6289ec9cc1bf27d` (`dc71e14`, "Add in-browser QR scanner to /join"; push `864bda9..dc71e14`). Vercel production deployment `dpl_DYWL5gWV3JABbSKmMmka3HZACPqc` built from `dc71e14` is `READY` and serves `https://kasambahai.vercel.app` (also `https://project-k11e4.vercel.app`). This supersedes the "uncommitted, not deployed" and "Pending: production rollout" notes in the entry below. Later docs-only commits to `main` start new production builds of the same app code.
- Verified on production (route visibility only, headless Chromium, release task `task_8d1f4434fc40`): `GET /join` returns 200 with the unchanged production CSP and no `Permissions-Policy`; the **Scan QR code** button, manual code field and disabled Continue button render; 0 console errors, failed requests or CSP violations.
- Not verified on production (superseded by the production smoke QA entry above): the camera was not tapped, so camera start, decode, Stop camera and teardown on the live site are unexercised (covered only by local QA `task_48d0184a8118` and `npm run qa:scanner`). A separate production smoke QA was dispatched and has no recorded result here yet.
- Still blocked: QR redemption. Hosted migrations and the four Edge Functions (`preview-invitation`, `redeem-invitation`, `manage-helper-access`, `finalize-attachment`) are not deployed or verified, so a scan reaches `/join-confirm` but cannot preview or join. No real phone testing has been done (iPhone Safari, Android Chrome, in-app WebViews, native `BarcodeDetector`, screen readers, 200% zoom).

## 2026-12-13 — In-browser QR scanner on /join (built; released as `dc71e14`, see above)

- Built on `main` at `864bda9` (uncommitted): explicit-tap **Scan QR code** camera on `/join`.
  - Video only, rear camera preferred.
  - `BarcodeDetector`, or the pinned `jsqr` 1.4.0.
  - The token goes through the existing `/join-confirm` step and is never auto-redeemed.
  - The camera turns off on success, Stop camera, errors, page hide and leaving the screen.
  - Manual code is kept and the CSP is unchanged. ADR-028 addendum.
- Verified:
  - `npm run check` (209 domain tests, 28 new) and the web export.
  - `npm run qa:scanner` 14/14, using the local export, the production CSP, a fake camera and an installed Chrome.
  - Independent review found no blockers; its two should-fix items, the reproducible teardown check and the stale docs, are addressed.
  - Interactive local browser QA passed (Gemini 4 Hydrogen, `task_48d0184a8118`): headless Chromium on the local web export with the production CSP and headers, hosted Supabase requests blocked, simulated camera. At 390x844, 320x640 and 1280x800 with reduced motion: no camera before tap; correct constraints; wrong-QR message with camera kept on; no horizontal overflow; Stop camera and keyboard focus return; permission-denied and no-camera fallbacks; teardown on page hide, tab hide, Back and late camera grant; valid QR and manual code reach `/join-confirm` with the token stored and no redeem call; 0 console errors, failed requests or CSP violations. This covers the `/join` scanner only, not the rest of the app.
  - Second independent review (Claude Opus 5.5 High, `task_cce93ab4ffa2`): Ship, no must-fix findings.
- Not verified: real iPhone Safari and Android Chrome, the browser `BarcodeDetector` path (QA used `jsQR`), in-app WebViews (Messenger, Viber), screen readers, 200% text zoom, and real camera hardware.
- Pending (superseded by the release entry above): production rollout. At the time of this entry the live site `https://kasambahai.vercel.app` still serves the old pre-scanner build (`864bda9`). Hosted Edge Functions are still not deployed, so after rollout scanning reaches `/join-confirm` but cannot preview or join there yet.

## 2026-12-13 — Vercel production web deployment live (hosted backend & sign-in incomplete)

- **Deployed (Vercel Production, personal Hobby plan, free `*.vercel.app`, no custom domain):** public app URL `https://kasambahai.vercel.app` (the first address `https://project-k11e4.vercel.app` stays attached; Vercel dashboard URL `https://vercel.com/sneaco-ai/kasambahai`). Production deployment `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL` (`READY`, rebuild of `dpl_HtQZTUJThkzXr2NGC87v5qUeBf47` with the new `EXPO_PUBLIC_APP_URL`) built from GitHub `SneacoAI/KasambahAI` `main` commit `864bda9232121215c7cc930df7e6bcde61043427` (`864bda9`). Vercel Production env keys set (Production only; Preview unset; names only): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_APP_URL`; project Node.js set to `22.x`. Hosted Supabase Auth (`thgzhsxsicjttmkdguzw`) `site_url` set to `https://kasambahai.vercel.app`, with `/auth/confirm` allowed on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app`. Pushing to `main` triggers another production build. Evidence: `output/vercel-deploy/REPORT.md`.
- **Verified (unauthenticated web only):** `npm run check` (181/181 domain tests) and local web export passed; live `GET /`, `/welcome`, `/sign-in`, `/join`, `/auth/confirm` return 200 HTML; `http://` redirects 308 to HTTPS; missing `/_expo/static/js/web/missing.js` and `/assets/missing.ttf` return 404; security headers (CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`) and `Cache-Control: no-cache` match `vercel.json`; served bundles contain hosted URL/publishable key/app URL and no `service_role` secret or `127.0.0.1:54321`; headless Chromium rendered `/`, `/sign-in`, `/join`, `/auth/confirm` with 0 console errors, 0 failed requests, and 0 CSP violations (no form submitted, no email sent).
- **Incomplete production functions & unverified gaps:**
  - **Edge Functions not deployed (`functions list` empty):** QR join (`preview-invitation`, `redeem-invitation`), helper access management (`manage-helper-access`), and photo/receipt finalization (`finalize-attachment`) are blocked in production until all four Edge Functions are deployed with `APP_WEB_ORIGINS=https://kasambahai.vercel.app,https://project-k11e4.vercel.app`. Keep `INVITATION_TRUST_CF_CONNECTING_IP` disabled/unset on hosted Edge Functions pending ingress header-provenance verification.
  - **Hosted DB migrations:** no migrations were deployed in this release; core tables exist, but completeness through `20261211000100_web_auth.sql` is unverified.
  - **Hosted Auth templates/settings & live sign-in email:** hosted OTP expiry (`3600` s vs. local `900` s), email-change subject, and magic-link/confirmation template `{{ .Token }}` content were not synced/compared, and no live email was sent via Resend SMTP — owner sign-in end-to-end is unverified.
  - **No authenticated live-site or device/phone QA:** signed-in flows, real phones, and M1–M12 acceptance remain unverified. [Operations](../docs/OPERATIONS.md#vercel)

## 2026-12-13 — Hosted Auth SMTP configured (Resend), delivery untested

- The existing hosted Supabase project SneacoAI/KasambahAI (ap-south-1) has Auth custom SMTP enabled with Resend: sender `KasambahAI <no-reply@ocpickleball.center>`, `smtp.resend.com`, port 465, username `resend`, password a send-only Resend API key ("KasambahAI Supabase SMTP") scoped to John's `ocpickleball.center` domain. The key value is not stored in the repository. Saved settings were reloaded and persisted.
- Not verified: no email has been sent, so production OTP delivery (arrival, sender display, spam filtering) is untested and needs one controlled test email. Hosted Auth email templates were not compared with `supabase/templates/`. No code, test, local Supabase or Mailpit change. [Operations](../docs/OPERATIONS.md#hosted-auth-email-resend-smtp)

## 2026-12-11 — Owner Home helper-invite copy

The stale "verify their number" wording found in B2 browser QA is corrected on the "Add your first helper" card and its accessibility label: helpers scan the QR code, enter their details and join. Copy only, checked in source and by `npm run check`; the card was not re-rendered. [Receipt](../output/release-readiness-qa/home-helper-copy-fix.md)

## 2026-12-11 — Local B1 database integration

The isolated local DB suite passes 111 tests with the optional confirmation-page case skipped. Automatic reset keeps the stack on the QR test bridge. The pantry lock test uses the helper's real session, and QR tests verify origin refusal and clean up open test invitations. Authenticated browser flows and hosted ingress verification are still pending. [B1 verification](../output/release-readiness-qa/b1-db-test-fixes-verification.md)

The review follow-up confirms that local Auth rejects the helper's old access token after access is revoked. The fast checks passed 181 domain tests and the isolated DB suite passed 111 tests with one optional case skipped. [Verification](../output/release-readiness-qa/revoked-access-token-test-fix.md)

## 2026-12-11 — Web-only auth and QR helper enrollment (ADR-028)

- Built: owner sign-in by emailed 6-digit code (primary) with a secondary tap-to-confirm link; QR join and Reconnect QR through Edge Functions; server-side helper revocation; optional helper contact number; SMS, phone and native-only code removed. Fixed the revoked helper recovery and email-change issues and addressed frontend parts of review findings #4–#6. [Frontend fixes](../output/release-readiness-qa/web-auth-frontend-fixes.md)
- QR rate limiting uses explicitly trusted `CF-Connecting-IP` and returns HTTP 503 when trust or a usable address is missing. IPv4-mapped addresses share the corresponding IPv4 bucket. DB tests and seeding now have a loopback-only test setup. Hosted ingress provenance and live execution remain pending. [Hardening report](../output/release-readiness-qa/web-auth-final-hardening.md)
- Behaviour now: a helper session the server refuses is dropped on the browser and `/inactive` shows "Access ended on this phone" once; there is no "inactive membership" session state any more (the server never lists a turned-off membership to its member). A turned-off co-owner reads as having no household and cannot create a new one; no dedicated screen.
- `npm run check` passed with 159 domain tests. The earlier web export had the `no-referrer` meta and no service credentials in `dist/`. Earlier unauthenticated browser QA (Hydrogen) passed on `/welcome`, `/sign-in`, `/auth/confirm`, `/join`, and guarded routes.
- Not verified: fresh-database `npm run test:db` with the web-auth migration, authenticated browser flows on a live local stack with Mailpit (owner sign-in, setup, email change, QR join, Reconnect QR, live revocation), the app under the documented CSP, real phones, hosted SMTP delivery (configured 13 December, untested), redirect, host or proxy behaviour. Uncommitted on `main` at `c613ce4`.

## 2026-11-30 — Owner Home module tile art

Home module tiles show whole, larger drawings in their own space; web captures only, no device QA.

## 2026-11-30 — Owner Home header and hero refinement

Owner Home uses a larger header and a light aqua hero (ADR-027 amendment); web captures only, no device QA.

## 2026-11-30 — Katuwang Daylight whole-app redesign (ADR-027)

- John reopened the frozen Calm-pass visuals: the app felt empty and dull, wasted space, had an unattractive Welcome, too few assets and weak hierarchy. Claude Opus built Katuwang Daylight across Welcome, owner Home, helper Tasks, Chores, Expenses/My claims, Pantry/My pantry, Kids (all tabs) and helper Kids, Helpers, Invite, Inbox, Account and shared forms, empty, loading, error and success states. Direction: `output/design-preview/visual-research-v2/research-brief.md`; build note: `output/design-preview/katuwang-daylight-build/build-note.md`.
- Art: John chose Neon's Tahanan Cutout pack (`src/ui/household-illustrations.neon-compare.tsx`, `assets/household-ui-neon-compare/`, atlas in `output/design-preview/asset-pack-neon-compare/`), used through `src/ui/art.tsx`. Sol's pack (`src/ui/household-illustrations.generated.tsx`) is the kept baseline. Welcome uses Neon's people-free A01 (Sunlit Doorway & Entryway Nook). Independent review #1–#12 fixes applied the same day (see `CHANGELOG.md`). Portrait avatars are unused on purpose. Medicine, photo proof, receipt review and confirmation sheets stay art-free.
- No API, schema, migration, auth, permission, route, domain rule or data-meaning change. The Katuwang Seal is untouched. `src/ui/illustrations.tsx` (the v1 objects) is no longer imported but was left in place.
- Checks: tokens in sync, typecheck, lint and Expo web export passed. Not verified: any rendered signed-in screen, browser or device QA, screen readers, 200% text, reduced motion on a device, Reanimated behaviour on native builds. Uncommitted on `main` at `c613ce4`.

## 2026-11-30 — Katuwang Seal integration and Unslop polish

- Brand kit wired in (ADR-026): `app.json` icon, Android adaptive foreground, splash image and web favicon now point at `assets/branding/app-icons/`; web adds a description and a white `theme-color`. The Welcome screen shows the horizontal lockup instead of the text label; the start loader shows the seal. New `src/ui/brand.tsx` (`BrandLockup`, `BrandSeal`) draws the kit's exact paths with `react-native-svg`.
- Unslop (light/polish mode) on the rendered build: cropped the lockup to its drawn bounds so the seal aligns with the text column, let it shrink to fit narrow columns, and changed "Tapos na. Salamat!" to "Tapos na. Salamat." No token, palette, font, route, API, schema or permission change.
- Files: `app.json`, `src/ui/brand.tsx` (new), `src/app/welcome.tsx`, `src/app/index.tsx`, `src/features/gate.tsx`, `src/app/occurrence/[id].tsx`, plus these continuity docs.
- Checks: `npm run typecheck` and `npm run lint` exit 0; `npx expo export --platform web` succeeded (favicon is the kit's seal tile). Headless Chrome renders of `/welcome` at 360, 1280 and 180 CSS px and a temporary synthetic `/dev-preview` route (deleted afterwards) showed no console errors and no horizontal overflow. Evidence: `output/design-preview/logo-integration-2026-11-30/`.
- Not verified: the start-loader seal as rendered (typecheck only; the synthetic capture hid it behind the tab bar), native icon/splash on a device or a native build, signed-in screens on the local stack, screen readers, OS font scaling. Uncommitted on `main` at `c613ce4`.


## 2026-11-29 — Calm pass follow-up fixes

After the design critique and an independent review (approved with changes), the calm pass got bounded UI fixes, all recorded in `docs/project-brief.md` ("Follow-up fixes") and the ADR-025 addendum:

- The tab bar never cuts a label. When large text or zoom makes the tabs wider than the bar, it scrolls sideways, keeps the selected tab in view, and shows a quiet arrow column at each end that has more tabs. With all tabs in view nothing changes.
- Home tiles share one layout, and their basis grows with text size so a pair stacks before words break.
- `LinkRow` stacks its icon and arrow above the words below 260pt at the person's text size.
- Pantry rows wrap by available space. Date tiles bleed to the edges, share one width and reveal the chosen or focused date.
- There are no heading roles inside controls.
- Reduced motion is read before animating and also covers the screen, sheet and photo fades.
- Three filled icons became outlines, and times and amounts use aligned digits.
- The `tint` edge token is now 70% (3.3:1).

Still uncommitted on `main` at `c613ce4`. Checks: token sync, `tsc --noEmit` and `expo lint` passed. A synthetic web preview (removed) covered 180, 320 and 360 CSS px, with large text simulated on the web only. Not verified: native devices and OS font scaling, TalkBack and VoiceOver, signed-in screens, and reduced motion on a device. Receipts are in `output/design-preview/ui-pass-2026-11-29/`.

## 2026-11-29 — Calm pass on the UI

Applied John's critique of the pushed Agos look (ADR-025; reasons in `docs/project-brief.md`, "Calm pass"): fixed labelled bottom bar instead of the floating dark pill, short pale hero panel with the house illustration and a 56px ring, Hanken Grotesk only, one outlined icon family plus decorative household illustrations, soft-rectangle buttons with a translucent `tint` variant for header actions, pantry status at the row's top right, equal date tiles for one-time dates, one 8/16px rhythm for day-grouped lists, shorter motion and no finish burst. Tokens changed in `docs/design-tokens.css` (regenerated). No API, schema, auth, permission, route or business-rule change; the Chores filter row is unchanged. Uncommitted on `main` at `c613ce4` alongside earlier work.

Checks this session: token sync, `tsc --noEmit` and `expo lint` passed. A temporary web harness with synthetic data (since removed) rendered Home, helper Tasks, Pantry, Chores Upcoming and the date tiles at 360×800 and 1280×900, with no console errors or horizontal overflow; screenshots in `output/design-preview/ui-pass-2026-11-29/`. Test suites were not run (not requested). Not verified: signed-in screens on the local stack, devices, screen readers, 200% text, reduced motion on a device.

## 2026-11-28 — Helper pantry creation

The forward migration adds owner-managed create permission per shared pantry category. Helpers with the exact grant can create an item with initial stock. The command records the helper's membership and checks current permission and active-item visibility on replay. Existing category grants start with creation disabled. The application API includes `setPantryCategoryGrant` and `PantryGrant.can_create`.

Backend and frontend are complete on the uncommitted worktree at `c613ce4`. `npm run check` passed, including 80 domain tests. The original disposable pantry database suite passed 18/18, and a transaction verified that a pre-migration grant defaults to false and a pre-migration owner create still replays. The follow-up suite passed 19/19 on a fresh disposable project, including the regression that verifies revocation waits for an authorized create to commit and then denies new creates and replays.

Desktop Expo web QA passed with verified browser tooling. The owner archived the sole synthetic item and removed its newly created category grant in the UI, preserving audit history. Physical-device QA is pending. Independent review returned Ship with no must-fix findings. Migration `20261128000100` is applied to shared local development Supabase.

## 2026-11-28 — Owner Home “Needs attention” section

- Owner Home now lists everything waiting on the owner in one “Needs attention” section, showing only nonzero rows: reported chore problems (opens Chores › Today, which also keeps earlier open work), chores to review (Chores › Needs review), expenses to review with their pending total (Expenses › Pending) and chores still open from earlier days (Chores › Today). The earlier-days count leaves out blocked and needs-review chores so nothing is counted twice. When every source has loaded and is empty, it says nothing needs the owner.
- The Home hero now speaks only about today's chores; its review and problem buttons moved into the new section. Approved-but-unpaid expenses stay on the Expenses tile and screen, not in the section.
- Expenses accepts a `filter` route parameter (`all`, `pending`, `approved`, `paid`) in the same pattern as Chores: the linked filter applies on arrival and a tapped chip wins until Home sends a different one. Helper “My claims” keeps its default.
- Changed only `src/app/(owner)/home.tsx` and `src/features/expenses/ExpensesScreen.tsx`. No API, schema, permission or styling-system changes. Checked with `tsc --noEmit` and ESLint on both files (both clean); no tests added or run and no live app QA. Uncommitted.
- Review follow-up (same day): the problem, review and earlier-days counts now come from the owner's loaded chore list, the same rows Chores shows, instead of the all-time server summary. Problems on future chores open Upcoming (Today when any are today or earlier, with the upcoming number in the row text). For the owner only, chores older than the 30-day window that are still open (to do, blocked, waiting for review, sent back) are now also loaded, newest first, capped at 200 (`OLDER_OPEN_LIMIT`), so they stay in Home and Chores; the main window keeps its existing 500-row cap, and helper lists are unchanged. Chores and Expenses now keep the filter in the route (`router.setParams`), so a Home link always applies even after the owner picked another chip; “See all for today” sends `today` explicitly. Edited `home.tsx`, `chores.tsx`, `ExpensesScreen.tsx`, `src/features/chores/data.ts` and `src/lib/api.ts` (new client read on the same table and RLS; no backend change). `tsc --noEmit` and ESLint on those five files passed; no tests run, no live QA.

## Latest status — 2026-11-28 UI/UX revamp

This section supersedes older “design frozen”, “do not restyle” and “no redesign” statements for this revamp only. It also supersedes the 17 November statement that Docker was available: on 2026-11-28 local Docker/Supabase stayed stopped by direction. Earlier browser evidence predates this revamp and does not verify the revised screens.

John approved Look A (token-identical Agos), 100% as the reference text size, and one horizontally scrolling Chores filter row. The revamp spans shared UI and Owner/Helper Home, Chores, chore forms and detail, Expenses, Pantry and Kids. It makes no API, route, schema, auth, permission, token or business-rule change. Other uncommitted API, domain and migration edits in the worktree come from earlier work, not this revamp. Nothing was committed or deployed (`main` at `c613ce4`, dirty).

The optional-photo subtitle now reads “A photo is optional. Tap here to add one.” per John's approval.

Evidence:

- Builder (Claude Opus): `npm run check` passed after implementation and again after review fixes (token sync, typecheck, lint, 80/80 domain tests); Expo web export succeeded; `/welcome` loaded with zero console and network errors.
- QA (Gemini 3.8 Flash Medium): horizontally scrolling filter row and keyboard focus verified at mobile width on the standalone preview. This is preview-only evidence.
- Final independent review: Ship, with six fixes confirmed and zero regressions.
- Anti-Slop audit: no blockers and three optional items. Only #2 (the subtitle) was approved and applied; #1 (Owner Home heading hierarchy) and #3 (web hover styling) remain unapplied.
- The subtitle change came after the checks, review and audit above. It passed lint on `src/features/chores/HelperPanel.tsx` and project typecheck; `npm run check`, web export and rendered QA were not rerun for it.

Not verified: signed-in production Expo/Supabase screens, real devices, 200% OS font scaling, screen readers (TalkBack/VoiceOver) and daylight legibility. Database tests were not run on 2026-11-28. Phase 1/M1–M12 remains unapproved.

References: `docs/visual-research-brief.md` (research) and `output/design-preview/` (preview, builder receipts, critiques, QA screenshot board, independent reviews, Anti-Slop audit).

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

## Historical record (superseded where inconsistent)

Updated 10 October 2026, Asia/Manila. Revision 2.

## Delivered planning work

- 10 October 2026: user reduced the current development offer to PHP 5,000. Updated the editable offer, generator and active planning references; feature scope is unchanged. Prior PHP 7,500 revision archived separately.

- Analyzed all six client-reference screens, with V01-V33 traceability and observations separated from defaults.
- Expanded Phase 1 and PHP 5,000 offer to include owner Home, Chores, Expenses/Reimbursements, Pantry/Shopping, Kids and restricted helper dashboard, plus QR joining.
- Revised architecture, data/API/workflows, permissions, tests, backlog/roadmap and shared agent memory.
- Preserved the supplied reference at docs/reference/client-app-visualization.png. It is illustrative, not real seed data.
- Prior two-page PDF retained as output/pdf/archive/KasambahAI-Client-Offer-v1.pdf; superseded.
- Revised three-page PDF is complete at output/pdf/KasambahAI-Client-Offer.pdf. Editable Markdown is the generator's content source, so wording changes propagate into the PDF. No signature/form fields.

## Implementation status (13 November 2026)

Platform selected and scaffolded: Expo SDK 58.0.25, React Native 0.88.1, React 19.3.0, TypeScript 6.0, expo-router 58.0.31, @supabase/supabase-js 2.119.0, Supabase CLI 3.1.0, vitest 5.1.0; exact versions in `package.json` and `package-lock.json`. Git initialised on `main`.

Implemented: three migrations (`supabase/migrations/`) for identity, memberships, one-use hashed QR invitations, audit, notifications, idempotency, private media with server-side byte verification (`supabase/functions/finalize-attachment`), and chores (versions, occurrences, submissions, review, problems, skip/restore/reassign, schedule edits, archive, hourly generation via pg_cron). All writes are command functions; tables are read-only through RLS. Domain rules in `src/domain`, API layer in `src/lib`, shared components in `src/ui`, tokens in `docs/design-tokens.css`.

Not implemented: every screen (`src/app/` is absent, the app does not run), expenses, pantry, kids, integrated Home, reminders/push, orphan-upload cleanup.

Verified on 13 November 2026: `npm test` domain rules 42/42 passed, domain and token tests 64/64 passed after the token test was corrected; `npm run typecheck` passed; `npm run lint` passed with no warnings; `npm run test:db` 47/47 passed against the local stack after a fresh `supabase db reset` (QR joining and races, household isolation, helper privacy, private media, chore lifecycle, removed member). Style tile rendered and checked at 1400px and 375px. Not verified: any app build, any device, real SMS, push.

Previously: no application source, migrations, cloud services, deployment or working screens. tools/build_client_offer.py is an artifact generator, not application implementation. Workspace D:\0Production\KasambahAI began empty; no Git repository has been initialized by these tasks.

## Active scope and next work

Phase 1 M1-M12 in [MVP](../docs/MVP.md). P1-01 platform/device/auth/QR spike and P1-02 scaffold. Latest Expo/React Native recommendation remains pending selection; do not assume original PWA architecture is final.

## Verification status

- 10 October price revision: regenerated and visually inspected all three PDF pages. Verified PHP 5,000 in all three price references and metadata, the 10 October revision date, and no PHP 7,500 in the current PDF. Feature scope is unchanged.

- All 28 Markdown files audited: no broken local links or unbalanced fenced blocks. Current scope and historical/superseded mentions reviewed for contradictions.
- Reference inventory V01-V33 and MVP M1-M12 checked for complete identifier coverage.
- Revised PDF generated from editable source, all three pages rendered with Poppler and visually inspected. pypdf/pdfplumber checks confirmed required features/price, three pages, no forms/signatures, no replacement characters and text within page margins. No observed clipping or overlap.
- No application tests/build/RLS/device/restore/payroll review has run. Mermaid source has not been separately rendered.

## Unconfirmed arrangements

Payment schedule, delivery date, support coverage, device/distribution choice and service costs. No new dates, fee increase or business identity was invented. Basic manual module scope is documented; advanced float/payroll/AI/offline/store release remain later.

Palette changed on owner review, 13 November 2026 (ADR-020): pure white page, light aquamarine actions with deep teal text, `primary-ink` for thin marks. After the change: domain and token tests 66/66 passed, `npm run typecheck` and `npm run lint` passed. Database tests not re-run (no database change). No screens exist yet.

Slice 1A screens built, 13 November 2026: welcome, phone and code sign-in, QR/code join, join confirmation, household setup, access-off screen, owner Home and Chores tabs, add/change chore, chore detail with photo sending, review and owner actions, Helpers, QR invite, inbox, account, helper My tasks. Verified the same day: typecheck, lint, web export, 66 domain/token tests, 47 database tests, and one full two-person journey in a browser on the local stack. Not verified: real devices, camera, real SMS, hosted backend, push. Expenses, pantry/shopping, Kids and reminders are not started.

Visual direction changed to "Agos" on owner review, 13–14 November 2026 (ADR-021): greeting, day ring, day timeline, floating menu, Bricolage Grotesque. Function unchanged. After the change: typecheck, lint and 66 domain/token tests pass; dashboards checked in a browser at 375px; database tests not re-run (no database change).

Remaining Phase 1 modules built, 14 November 2026 (design approved by the owner the same day, further design changes deferred):

- **Expenses and reimbursements** (P1-07, P1-08): claims with private receipt photos, immutable revisions, owner review (approve, send back, decline), one full settlement, void with reversal, owner-only month totals, same-days comparison and weekly chart. Money is integer centavos end to end.
- **Pantry and shopping** (P1-09, P1-10): items with exact three-decimal quantities and fixed units, derived stock state, per-item and per-category sharing (view or update), adjustment history, shopping list with atomic one-time restock.
- **Kids** (P1-11, P1-12): child profiles, School/Meals/Medicine/Notes records with explicit per-helper sharing and version history, planned activities with daily occurrences, completion, medicine reminders that can only be acknowledged, owner-only reopen.
- **Home, inbox, reminders** (P1-13): Home module tiles from one overview command, inbox opens every notification kind, in-app due-soon and overdue reminders with generic text.

Verified locally the same day: typecheck, lint, web export, 78 domain tests, 88 database tests, owner and helper screens checked by content in a browser with a seeded demo household (`npm run db:reset` then `npm run demo:seed`).

Not built, by decision or for lack of access: push delivery (in-app inbox only), real SMS, hosted backend, pantry item photos and child portraits, saved expense drafts (the form holds a draft only while open), partial payments, helpers creating pantry items, monthly recurrence for Kids activities, linking a purchase to an expense, language toggle. Not verified: any real device, camera and gallery pickers on a phone, TalkBack/VoiceOver, the M1-M12 acceptance run and pilot.
