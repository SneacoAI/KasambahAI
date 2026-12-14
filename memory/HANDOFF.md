# Development handoff

## 2026-12-14 — QR proxy deployed and production integration QA passed

**Done:** `INVITATION_PROXY_SECRET` is provisioned in Vercel Production and hosted Supabase `thgzhsxsicjttmkdguzw` (with `INVITATION_TRUST_CF_CONNECTING_IP` unset), `preview-invitation` and `redeem-invitation` v3 are `ACTIVE`, and commit `c8e7fb3` is live as Vercel Production `dpl_9EgLTBdsKcTSiLeY71Tc694mczEF` (`READY` at `https://kasambahai.vercel.app`). Production integration QA passed: direct unauthenticated POSTs to both Supabase function hosts returned HTTP 403 `invalid_request` with 0 bucket impact; 11 sequential preview requests rotating forged IP headers (`X-Vercel-Forwarded-For`, `X-Forwarded-For`, `X-Real-IP`, `X-Invitation-Client-IP`) returned HTTP 200 `not_found` for 1–10 and HTTP 429 `too_many_attempts` for 11 inside one `preview_failed_ip` bucket; disposable-fixture checks passed valid join preview, join redemption + `helper_qr` session binding, Reconnect QR (`rebind`) + old-session revocation, unknown/expired/used/replayed rejection, single-winner concurrent redemption, and bound helper permissions/household isolation (including unbound-session blocking), with all disposable records deleted and verified back to exact baseline counts. No real emails were sent. [Release report](../output/vercel-deploy/production-qr-proxy-release-REPORT.md) · [Integration QA](../output/release-readiness-qa/production-qr-proxy-integration-qa.md)

**Not verified / still open:** (1) second-IP rate-limit check (only one egress IP was available during QA), (2) deploying `manage-helper-access` and `finalize-attachment` Edge Functions, (3) aligning hosted Auth templates/settings and running one controlled Resend SMTP sign-in email test, (4) interactive authenticated browser UI and real-phone camera QA on `/join` -> `/join-confirm` -> helper dashboard, and (5) Phase 1 M1–M12 acceptance. [Rollout](../docs/OPERATIONS.md#production-qr-ingress-rollout)

## 2026-12-14 — Hosted QR endpoints active, ingress prerequisite unresolved

The migration ledger matches all 12 repository versions. `preview-invitation` and `redeem-invitation` are active on the production Supabase project with both app origins allowed. Both return HTTP 503 with trust unset, as verified over HTTPS. The coordinator has the blocker. Establish approved, verified ingress for the client-address limiter or approve a replacement limiter that preserves abuse protections. Then verify valid, invalid, expired and replayed tokens, a single authorized helper session, and household isolation with a disposable fixture. No synthetic records or emails were created. [Deployment receipt](../output/release-readiness-qa/production-qr-backend.md)

## 2026-12-13 — Production smoke QA of the /join scanner passed

**Done:** interactive production smoke QA of `https://kasambahai.vercel.app/join` passed (Gemini 4 Hydrogen Medium, headless Chromium, deployment `dpl_DYWL5gWV3JABbSKmMmka3HZACPqc` from `dc71e14`; receipt `C:/Users/johnk/AppData/Roaming/orca/agy-sessions/0a73ae46094577f523dbad695ce2f4e2/brain/73880add-0655-4079-9d52-e531b8d4f5c1/prod-smoke-qa-report.md`). At 390x844, 320x640 and 1280x800 the page returned 200 with 0 console, page, network, HTTP >= 400 or CSP errors, no horizontal overflow, and both **Scan QR code** and the manual code fallback visible. A fake-camera smoke on the live site confirmed the camera opens only after the tap and **Stop camera** tears it down; without a camera grant, the blocked-camera fallback rendered. Nothing was submitted or redeemed and no settings were touched. This supersedes the "camera was not tapped" and "no recorded result here yet" notes in the release entry below. A later docs-only commit also deployed as `dpl_D1y38k2QM6xbanMCzjaAK1NQHndA` (`READY`, same app code). **Not verified:** QR decode or redemption on production, real phone cameras, and whole-app flows. **Still blocked:** QR redemption, until hosted Edge Functions and migrations are deployed and verified. **Next:** deploy and verify the Edge Functions and migrations, then test the scanner end to end on real phones.

## 2026-12-13 — QR scanner released to Vercel production

**Done:** the scanner was committed and pushed to `main` as `dc71e145192b738dd3ee4044c6289ec9cc1bf27d` (`dc71e14`), and Vercel production deployment `dpl_DYWL5gWV3JABbSKmMmka3HZACPqc` built from it is `READY` at `https://kasambahai.vercel.app`. On production, `/join` returns 200 under the unchanged CSP and renders the **Scan QR code** button with 0 console errors, failed requests or CSP violations. This supersedes the "uncommitted" and "old pre-scanner build" notes in the entry below. **Not verified:** route visibility is all that was checked on production; the camera was not tapped there, so live camera start, decode, Stop camera and teardown are covered only by local QA. A production smoke QA was dispatched and has no recorded result here yet (superseded: it passed, see the entry above). No real phone testing has been done. **Still blocked:** QR redemption on the live site, until hosted migrations and the four Edge Functions are deployed and verified (see the Vercel deployment entry below). **Next:** record the production smoke QA result, deploy and verify the Edge Functions and migrations, then test the scanner end to end on real phones.

## 2026-12-13 — In-browser QR scanner on /join (built; released as `dc71e14`, see above)

**Done:** helpers can tap **Scan QR code** on `/join` to read the owner's QR with the camera (`src/features/join/QrScanner.tsx`, `src/domain/qr-scanner.ts`, `src/app/join.tsx`, `src/ui/core.tsx`, pinned `jsqr` 1.4.0, `scripts/qa/`, `tests/domain/qr-scanner.test.ts`). The token goes to the existing `/join-confirm` step and is never auto-redeemed; manual code entry stays. `npm run check` (209 domain tests) and `npm run qa:scanner` 14/14 pass. Interactive local Chromium QA passed every tested camera, QR and manual-code path at 390x844, 320x640 and 1280x800 with a simulated camera and hosted Supabase blocked. Independent review says Ship with no must-fix findings. **Not verified:** real iPhone and Android phones, the native `BarcodeDetector` path, in-app WebViews, screen readers and 200% zoom; this QA covers the `/join` scanner only. **Not done (at the time; superseded by the release entry above):** the work was uncommitted, and the live site `https://kasambahai.vercel.app` still serves the old pre-scanner build (`864bda9`). QR redemption on the live site stays blocked until the four Edge Functions are deployed (see the deployment entry below). **Next:** with John's approval, commit and push to roll out (pushing `main` starts a Vercel production build), deploy the Edge Functions, then test the scanner on real phones.

## 2026-12-13 — Vercel production web deployment live (hosted backend incomplete)

**Done (`output/vercel-deploy/REPORT.md`):** Commit `864bda9232121215c7cc930df7e6bcde61043427` (`864bda9`) was pushed to GitHub `SneacoAI/KasambahAI` `main` and deployed on Vercel (personal Hobby plan, free `*.vercel.app`, no custom domain) at public app URL `https://kasambahai.vercel.app` (the first address `https://project-k11e4.vercel.app` stays attached; deployment `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL`, `READY`; dashboard URL `https://vercel.com/sneaco-ai/kasambahai`). Vercel Production env keys `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `EXPO_PUBLIC_APP_URL` are set (Production only; Preview unset) and project Node.js is set to `22.x`. Hosted Supabase Auth `site_url` are set to `https://kasambahai.vercel.app`, with `/auth/confirm` allowed on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app`. Unauthenticated HTTP and headless-Chromium checks passed (200 HTML on `/`, `/welcome`, `/sign-in`, `/join`, `/auth/confirm`; 308 HTTPS redirect; 404 on missing assets; all five security headers and `Cache-Control: no-cache`; 0 console/CSP errors; no `service_role` key or `127.0.0.1:54321` in served bundles). **Not done / blocked in production:** no DB migrations or Edge Functions were deployed — QR join (`preview-invitation`, `redeem-invitation`), helper access management (`manage-helper-access`), and photo/receipt finalization (`finalize-attachment`) fail in production until all four Edge Functions are deployed with `APP_WEB_ORIGINS=https://kasambahai.vercel.app,https://project-k11e4.vercel.app` (keep `INVITATION_TRUST_CF_CONNECTING_IP` disabled/unset pending ingress verification); hosted migration completeness through `20261211000100_web_auth.sql` is unverified; hosted Auth templates/settings (OTP expiry 3600s vs. local 900s, email-change subject, `{{ .Token }}` presence) are not synced/compared and no live email was sent via Resend SMTP, so owner sign-in end-to-end is unverified; authenticated web QA and device/phone QA have not run. **Next:** (1) verify hosted DB migrations through `20261211000100_web_auth.sql`, (2) deploy all four Edge Functions with `APP_WEB_ORIGINS=https://kasambahai.vercel.app,https://project-k11e4.vercel.app` (keeping `INVITATION_TRUST_CF_CONNECTING_IP` unset), (3) align hosted Auth settings/templates with `supabase/templates/` and run one controlled Resend SMTP sign-in email test, then (4) run authenticated live-site and device QA. Note: pushing commits to `main` triggers another Vercel production build. [Operations](../docs/OPERATIONS.md#vercel)

## 2026-12-13 — Hosted Supabase Auth SMTP configured with Resend

**Done (hosted setting, no code change):** the existing hosted Supabase project SneacoAI/KasambahAI (ap-south-1) now has Auth custom SMTP enabled with Resend: sender `KasambahAI <no-reply@ocpickleball.center>`, host `smtp.resend.com`, port 465, username `resend`. The password is a send-only Resend API key named "KasambahAI Supabase SMTP", scoped to John's `ocpickleball.center` domain; its value is not recorded anywhere in the repository. The settings were reloaded and confirmed to persist. **Not done:** no email was sent, so production OTP delivery is untested. **Next:** run one controlled test email through the hosted sign-in flow to an address John controls and check the code arrives, the sender displays correctly and it is not spam-filtered; confirm hosted Auth email templates match `supabase/templates/`. [Operations](../docs/OPERATIONS.md#hosted-auth-email-resend-smtp)

## 2026-12-13 — Owner sign-in leads with the emailed code

**Done:** per John, the 6-digit emailed code is now the primary owner sign-in (`src/app/sign-in.tsx`, `src/features/auth/email.ts`, email templates). The backup link stays in the email because the local DB test (`tests/db/web-auth.test.ts`) and email-change confirmation rely on it; `/auth/confirm` still verifies only after a tap. No tests, Docker, Supabase or email sending were run. **Next:** run `npm run check` and the local DB auth tests; verify real code delivery through the hosted SMTP sender (configured 13 December, see the entry above) before real owners are expected to receive codes. Hosted Auth email templates, if edited in the dashboard, must be updated to match `supabase/templates/`.

## 2026-12-11 — Owner Home helper-invite copy

**Done:** the "Add your first helper" sentence and its accessibility label in `src/app/(owner)/home.tsx` now read "Show a QR code. They scan it, enter their details and join." This closes the copy item logged by B2 browser QA. [Receipt](../output/release-readiness-qa/home-helper-copy-fix.md)

## 2026-12-11 — B1 local test fixes verified

`npm run check` passed all 181 domain tests, and `npm run test:db` passed 111 tests with one optional case skipped after its own reset on `kasambahai-qr-test`. The loopback-only runbook is the entry point for future local DB testing. The recorded local gateway result verifies Edge POST rejection. Authenticated browser and hosted CORS checks remain the next release evidence. [B1 verification](../output/release-readiness-qa/b1-db-test-fixes-verification.md)

The independent review follow-up now checks the revoked access token directly with Auth alongside the existing storage, RPC and refresh-token refusal assertions. The full local suite passed after the standard reset. [Verification](../output/release-readiness-qa/revoked-access-token-test-fix.md)

## 2026-12-11 — Web-only auth: review fixes and QR hardening

**Done:** review findings #1, #2 and frontend parts of #4–#6 (`output/release-readiness-qa/web-auth-frontend-fixes.md`): helper session recovery and Reconnect QR preservation (`src/lib/session.tsx`, `src/app/index.tsx`, `src/app/join.tsx`, `src/app/join-confirm.tsx`, `src/app/inactive.tsx`), email-change step 1 (`src/features/auth/email.ts`), new `src/domain/auth.ts` and `tests/domain/auth.test.ts`, six native packages and the stale `deno.json` removed, web-only docs and `EXPO_PUBLIC_APP_URL` documented. `npm run check` and a fresh web export pass.

**QR rate limiting.** Explicit trust in `CF-Connecting-IP` is required. The default is HTTP 503 for preview and redemption. The limiter folds IPv4-mapped IPv6 into its IPv4 bucket. A temporary loopback-only mode serves the DB tests and demo seeder. `npm run check` passed with 159 domain tests. [Hardening report](../output/release-readiness-qa/web-auth-final-hardening.md)

**Next steps**

1. Keep `INVITATION_TRUST_CF_CONNECTING_IP` unset on hosted Edge Functions. Enabling it in a future authorized run requires verifying header overwrite on all exposed routes, closing bypass routes, and verifying distinct external client buckets. [Operations](../docs/OPERATIONS.md#web-hosting-requirements-hosting-neutral)
2. With John's approval for Docker and a disposable local database, run `npm run test:db` using the isolated test session. Then verify authenticated browser flows with local Mailpit and trusted QR ingress, including owner link and code sign-in, setup, two-step email change, QR join, Reconnect QR after clearing site data, and live helper revocation. [Local QR test setup](../docs/OPERATIONS.md#local-qr-integration-tests-and-demo-seed)
3. When John chooses a host: apply "Web hosting requirements" in `docs/OPERATIONS.md`, then check headers, SPA fallback for `/join` and `/auth/confirm`, and zero CSP violations in the browser console.
4. Not done on purpose: deployment, hosted Supabase settings, SMTP. Pre-existing `expo install --check` warnings (expo-router, react-native, react-native-screens patch versions) were left alone.

## 2026-11-30 — Owner Home module tile art

**Done:** `ModuleTile` in `src/ui/parts.tsx` recomposed (art above words on phones, beside them on wide tiles). Checks and headless Chromium captures pass. Receipt: `output/design-preview/katuwang-daylight-build/home-module-tile-art-receipt.md`. **Open:** native device and large system text; John's visual approval.

## 2026-11-30 — Owner Home header and hero refinement

**Done:** light aqua owner hero and larger header, local to `src/app/(owner)/home.tsx`; `Hero` in `src/ui/parts.tsx` now serves helper Tasks only. Typecheck, lint, token check, 80 domain tests and headless Chromium captures pass. Receipt: `output/design-preview/katuwang-daylight-build/home-header-hero-receipt.md`. **Open:** native device, large system text and screen reader; John's visual approval.

## 2026-11-30 — Katuwang Daylight whole-app redesign (ADR-027)

**Done:** tokens (canvas, hero, control edge, module and status colours, 800 display weight), shared UI (`core`, `parts`, `forms`, new `motion.tsx` and `art.tsx`), and every module screen listed in `CHANGELOG.md`. Unslop light polish applied. Typecheck, lint, token check and web export pass. Uncommitted; preserve all earlier work.

**Next (Gemini 3.8 Flash Medium QA, then accessibility audit and independent review):**

- Welcome at 320, 360 and 1280 px and 200% zoom: scene, story cards scroll sideways, both buttons stay pinned; no horizontal overflow.
- Owner Home above the fold on 360×800: hero, Needs attention card and household row. Each attention row opens the right Chores or Expenses filter. Helper cards and Add helper open Helpers and Invite. Bento figures match the module screens.
- Helper Tasks: Next card opens the right chore; ring and "x of y done today" agree.
- Chores filters still scroll sideways; blocked/redo show red edge and badge, review/past due amber.
- Expenses: two-up pair sets Pending / Approved filters; helper My claims shows no household totals. Pantry: status badge top right, quantity right-aligned; category marks render. Kids: Medicine tab has no art anywhere, including the child card.
- Reduced motion: no press scale, no fade-in, bars and success mark static. Check Reanimated on a native dev build (only web bundling was verified).
- Fixed after review: `Reveal` now starts at 85% opacity, so blocks stay visible if worklets fail.
- Art pack switched to Neon's Tahanan Cutout (`src/ui/art.tsx` imports `household-illustrations.neon-compare.tsx`). Neon's people-free A01 is integrated on Welcome. Neon now prefixes every gradient and clip-path id per instance with React `useId` (its own Chromium hidden-first-instance check passed). Still to check in the app on web: Home's Kids and Expenses tile art paints while the Kids and Expenses tabs are also mounted. Native rendering of the Neon pack is unverified.

## 2026-11-30 — Katuwang Seal integration and Unslop polish

**Done:** ADR-026. Icon, adaptive foreground, splash and favicon come from `assets/branding/app-icons/` via `app.json` (old `assets/images/` files left unused, not deleted). Welcome shows `BrandLockup` (28px seal height, about 190 wide, shrinks to fit); `/` loading shows `BrandSeal` (48px). Light Unslop polish: lockup cropped to its drawn bounds, fit-to-width, and one exclamation mark removed ("Tapos na. Salamat."). Typecheck, lint and Expo web export pass. Uncommitted on `main` at `c613ce4`; preserve all earlier work.

**Next (Gemini 3.8 Flash Medium QA, then accessibility and independent review):**

- Welcome at 360, 320, 1280 and 200% browser zoom: lockup aligned with the text, readable as "KasambahAI" by a screen reader (one image, no duplicate text), no overflow. Note the existing display heading breaks "Magandang" mid-word at 180 CSS px; that predates this change.
- Start loader on a slow load shows the seal above the loading rows.
- Favicon in the browser tab; native launcher icon, adaptive icon mask and splash need a dev build on a device (not done).
- Helper chore done screen shows "Tapos na. Salamat.".
- Not wired: the kit's apple-touch-icon and web manifest (needs a custom `public/index.html` with `web.output: single`).


## 2026-11-29 — Calm pass follow-up fixes

**Done:**

- `TabBar`: equal tabs when they fit. A tab outgrowing its share widens, and the bar scrolls; the selected tab is revealed. While tabs are off an end, a muted arrow column with a hairline marks that end, scrolls on tap, and carries a "Swipe sideways for more tabs" hint.
- `ModuleTile`: one layout, with a basis of 120 × text size (up to 2×).
- `LinkRow`: stacks below 260pt at the person's text size.
- `StockRow`: wraps by available space.
- `DateTiles`: bleed, uniform width, and reveal of the chosen or focused date.
- No heading roles inside controls.
- `useReducedMotion` now lives in `src/ui/core.tsx`. It reads reduced until the setting is known, and covers the Stack, `Sheet` and `PrivatePhoto`.
- Outline icons replace `cash-clock`, `cash-check` and `image-broken-variant`.
- The `--color-primary-edge` token is 70%.

Details are in `docs/project-brief.md` ("Follow-up fixes") and the ADR-025 addendum. Uncommitted on `main` at `c613ce4`; preserve all earlier work.

**Evidence:** token sync, `tsc --noEmit` and `expo lint` passed. A synthetic web preview (removed) was checked at 180, 320 and 360 CSS px, with large text simulated on the web at 1.6× and 2× by scaling the rendered text and the reported font scale. This is not native evidence. Receipts: `followup-receipt.md`, `linkrow-fix-receipt.md` and `review-fixes-receipt.md` in `output/design-preview/ui-pass-2026-11-29/`.

**Next:**

- Signed-in owner and helper QA on the local stack (ask before starting Docker).
- Android and iOS at 150–200% OS text, TalkBack and VoiceOver, reduced motion on a device, then the final Anti-Slop audit.
- The arrow column itself is the press target: 48dp wide, with its height following the bar (64 at normal text, 80 at 2× in the preview), and no hit slop reaching into the neighbouring tabs. It is hidden from screen readers; swiping and keyboard focus reach every tab. `TabBar` no longer snaps back to the selected tab when an arrow appearing or going changes the width. The selected or focused tab stays in view only until the person scrolls or taps an arrow. Trade-off: at 180 CSS px with both arrows showing, only 84px of tabs is visible. These were synthetic web checks only, not native (`output/design-preview/ui-pass-2026-11-29/tab-cue-target-receipt.md`).

## 2026-11-29 — Calm pass on the UI

Applied John's critique of the pushed Agos look (ADR-025; reasons in `docs/project-brief.md`, "Calm pass"): fixed labelled bottom bar instead of the floating dark pill, short pale hero panel with the house illustration and a 56px ring, Hanken Grotesk only, one outlined icon family plus decorative household illustrations, soft-rectangle buttons with a translucent `tint` variant for header actions, pantry status at the row's top right, equal date tiles for one-time dates, one 8/16px rhythm for day-grouped lists, shorter motion and no finish burst. Tokens changed in `docs/design-tokens.css` (regenerated). No API, schema, auth, permission, route or business-rule change; the Chores filter row is unchanged. Uncommitted on `main` at `c613ce4` alongside earlier work.

Checks this session: token sync, `tsc --noEmit` and `expo lint` passed. A temporary web harness with synthetic data (since removed) rendered Home, helper Tasks, Pantry, Chores Upcoming and the date tiles at 360×800 and 1280×900, with no console errors or horizontal overflow; screenshots in `output/design-preview/ui-pass-2026-11-29/`. Test suites were not run (not requested). Not verified: signed-in screens on the local stack, devices, screen readers, 200% text, reduced motion on a device.

**Next:** Gemini 3.8 Flash Medium QA of the signed-in owner and helper screens at phone and web sizes (needs the local stack; ask before starting Docker), including large text and reduced motion; then independent review and the final Anti-Slop audit. `Owner Home`'s Helpers tile, the chore form date tiles and Kids planning have no signed-in rendering evidence yet. The unused `@expo-google-fonts/bricolage-grotesque` and `encode-sans-condensed` packages (the latter used by `scripts/make-icons.py`) were left installed.

## 2026-11-28 — Helper pantry creation handoff

Use `listPantryGrants` to read `can_create`. The owner can call `setPantryCategoryGrant(workspaceId, membershipId, category, access, canCreate)` with access `none`, `view` or `update`. `none` removes the grant. Keep the existing item-sharing command for individual items.

The helper passes a currently permitted category and no existing item to `savePantryItem`. Retain the key and submitted payload for lost-response retries. `no_create_permission` means the category no longer allows creation or never did. `not_found` can also mean inactive membership or an unavailable item on replay. `pantry_save_conflict` deliberately gives no details about an existing item.

Backend and frontend are complete. `npm run check` passed all 80 domain tests. The original disposable pantry DB suite passed 18/18 and the follow-up passed 19/19 with the create-versus-revoke regression. Desktop Expo web QA passed with verified browser tooling. The owner archived the sole synthetic item and removed its newly created category grant in the UI, preserving audit history. Independent review returned Ship with no must-fix findings. Migration `20261128000100` is applied to shared local development Supabase. Physical-device QA is pending.

## 2026-11-28 — Owner Home “Needs attention” section

- Owner Home now lists everything waiting on the owner in one “Needs attention” section, showing only nonzero rows: reported chore problems (opens Chores › Today, which also keeps earlier open work), chores to review (Chores › Needs review), expenses to review with their pending total (Expenses › Pending) and chores still open from earlier days (Chores › Today). The earlier-days count leaves out blocked and needs-review chores so nothing is counted twice. When every source has loaded and is empty, it says nothing needs the owner.
- The Home hero now speaks only about today's chores; its review and problem buttons moved into the new section. Approved-but-unpaid expenses stay on the Expenses tile and screen, not in the section.
- Expenses accepts a `filter` route parameter (`all`, `pending`, `approved`, `paid`) in the same pattern as Chores: the linked filter applies on arrival and a tapped chip wins until Home sends a different one. Helper “My claims” keeps its default.
- Changed only `src/app/(owner)/home.tsx` and `src/features/expenses/ExpensesScreen.tsx`. No API, schema, permission or styling-system changes. Checked with `tsc --noEmit` and ESLint on both files (both clean); no tests added or run and no live app QA. Uncommitted.
- Review follow-up (same day): the problem, review and earlier-days counts now come from the owner's loaded chore list, the same rows Chores shows, instead of the all-time server summary. Problems on future chores open Upcoming (Today when any are today or earlier, with the upcoming number in the row text). For the owner only, chores older than the 30-day window that are still open (to do, blocked, waiting for review, sent back) are now also loaded, newest first, capped at 200 (`OLDER_OPEN_LIMIT`), so they stay in Home and Chores; the main window keeps its existing 500-row cap, and helper lists are unchanged. Chores and Expenses now keep the filter in the route (`router.setParams`), so a Home link always applies even after the owner picked another chip; “See all for today” sends `today` explicitly. Edited `home.tsx`, `chores.tsx`, `ExpensesScreen.tsx`, `src/features/chores/data.ts` and `src/lib/api.ts` (new client read on the same table and RLS; no backend change). `tsc --noEmit` and ESLint on those five files passed; no tests run, no live QA.

## Latest handoff — 2026-11-28 UI/UX revamp

This section supersedes older “design frozen”, “do not restyle” and “no redesign” statements for this revamp only, and the 17 November statement that Docker was available. Local Docker/Supabase stayed stopped on 2026-11-28; do not start it without the developer's direction. Earlier browser evidence predates this revamp.

**Done:** John approved Look A (token-identical Agos), 100% as the reference text size, and one horizontally scrolling Chores filter row. Implemented across shared UI and Owner/Helper Home, Chores, chore forms and detail, Expenses, Pantry and Kids. The optional-photo subtitle now reads “A photo is optional. Tap here to add one.” per John's approval. No API, route, schema, auth, permission, token or business-rule change. Uncommitted on `main` at `c613ce4`, alongside earlier uncommitted work; preserve all of it. Not deployed.

**Evidence:** Claude Opus reported `npm run check` passing after implementation and after review fixes (token sync, typecheck, lint, 80/80 domain tests), a successful Expo web export, and `/welcome` loading with zero console and network errors. Gemini 3.8 Flash Medium verified the filter row's horizontal scrolling and keyboard focus at mobile width on the standalone preview only. Final independent review: Ship, six fixes confirmed, zero regressions. Anti-Slop audit: no blockers, three optional items. The later subtitle change passed lint on its file and project typecheck only.

**Still open:**

1. QA the signed-in production Expo/Supabase screens (needs the local stack), including the new subtitle.
2. Check real devices, 200% OS font scaling, screen readers and daylight legibility.
3. Anti-Slop findings #1 (Owner Home heading hierarchy) and #3 (web hover styling) are not approved; do not apply them without John's selection.
4. `output/design-preview/kasambahai-uiux-build-receipt.md` section 6 lists reversible builder choices made without explicit approval.

Details: `docs/visual-research-brief.md` (research) and `output/design-preview/` (preview, builder receipts, critiques, QA screenshot board, independent reviews, Anti-Slop audit).

## Latest verification — 17 November 2026

This section supersedes the stopped-Docker and pending child/chore statements below. Docker and the local web app were available for this pass. No reset, deployment, redesign or scope change.

Browser evidence now includes child note create/edit/share/revoke/remove, activity create/edit/helper-complete/owner-reopen/remove, child archive, chore custom-date validation/create/review/redo/resubmit/approve/skip/restore/reassign, revoked helper access, same-day definition editing, problem report/resolve, standard completion and archive. Account save/reload, inbox deep-link/read-all and QR create/manual-code/cancel also passed. See `docs/CRUD_VERIFICATION.md` for limits.

Fixed the chore API call to send the explicit household effective date promised by the UI; previously a same-day one-time edit failed because the server defaults to tomorrow. Kids forms now keep input on errors, display errors inside the sheet and guard overlapping commands. History says submission rather than photo for photo-free attempts; archive copy accurately describes which occurrences remain.

Checks: `npm run check` passed (tokens, typecheck, lint, 80 domain tests); command-validation database suite passed 2 tests with `KASAMBAHAI_SKIP_RESET=1`, including same-day edit preserving occurrence identity. New copy-only changes followed that check. No full fresh-database suite or phone/hosted/SMS verification in this pass. Remaining failure injection, individual Kids tab variants, QR redemption via UI and physical media capture are not signed off. Phase 1/M1–M12 remains unapproved.

## Latest CRUD evidence — 16 November

Expense create/correct/resubmit/approve/pay/void, helper submit/decline feedback, receipt upload, and child create/edit were exercised through the browser. Details are in `docs/CRUD_VERIFICATION.md`. Docker stopped again on the next continuation; web server restarted, developer asked to reopen Docker. Child notes/plans and chore exception clicks remain pending. Kids read-error states corrected; no deployment or reset.

## 16 November 2026 — CRUD continuation

See `docs/CRUD_VERIFICATION.md` (repository root relative) for the pantry clicks actually verified, four frontend files corrected, and remaining owner/helper flows. Docker Desktop is currently stopped; the developer was asked to start it. Do not equate typecheck/lint/domain tests with end-to-end verification. No reset, deployment or redesign.

Updated 15 November 2026. Read [AGENTS](../AGENTS.md), [MEMORY](../MEMORY.md), [state](PROJECT_STATE.md), [MVP](../docs/MVP.md), [backlog](../docs/BACKLOG.md) and [design brief](../docs/project-brief.md). A self-contained summary for a new engineer or another AI assistant is in [HANDOFF-CHATGPT](../HANDOFF-CHATGPT.md).

## Current status — 15 November 2026 logic fixes

This section supersedes older planning/status statements below. Expo/React Native/TypeScript is implemented. All seven basic modules exist locally, with the approved Agos design frozen and the PHP 5,000 scope unchanged. Their existence does not establish M1–M12 release completion.

- Fixed malformed money/quantity parsing: incorrect comma grouping and embedded spaces/symbols are rejected instead of silently changing values. Client quantity maximum now matches the server (999999).
- Fixed all six chore mutation version checks to reject null expected versions; review requires the current submission and a non-null decision.
- Stock adjustment, shopping purchase, settlement, chore submission and issue retries now check persisted request details and actor identity. Stock retries also enforce current update permission.
- Added three forward migrations; applied locally without database reset. Existing demo data was retained; regression tests added synthetic records in test households.
- Verified this session: `npm run check` (tokens, typecheck, lint, 80 domain tests); 42 database tests across pantry, expenses, Kids, Home and command-validation. The command-validation test was rerun after chore retry changes. Final local security advisors returned no warnings/errors; migration history confirms all three migrations applied. Typecheck also passed after the final test additions.
- Not rerun: full foundation/media suite, web export, browser/device walkthrough, fresh database rebuild. No real SMS, hosted backend or real-phone evidence. No deployment or remote changes.
- Known scope gaps remain: pantry photos, child portraits and helper pantry creation permission. In-app reminders exist; push, orphan-upload cleanup, durable offline, payroll and AI remain absent. See `HANDOFF-CHATGPT.md` for earlier walkthrough gaps.

## Next steps

1. Continue local verification of the unclicked exception flows listed in `HANDOFF-CHATGPT.md`, including upload failures and access revocation. Do not restyle.
2. Verify the full foundation/media suite on a deliberately disposable test database; the default `npm run test:db` resets local data. Do not reset the developer's demo silently.
3. Close remaining basic-scope gaps and collect M1–M12 evidence. Owner navigation is Home/Chores/Expenses/Pantry/Kids; helper management is reached outside the tab bar.
4. Real phones, a hosted backend and a real SMS provider are still needed for eventual end-to-end delivery; current direction is to stay local. Do not deploy or start Docker without the developer's direction.

## Local environment

`npm run db:start` (Docker required), `npm test`, `npm run test:db`. `.env` holds the local URL and publishable key and is git-ignored; see `.env.example`. There is no phone or SMS sign-in any more (ADR-028). Owner sign-in emails land in local Mailpit at `http://127.0.0.1:54324`; `npm run demo:seed` creates the demo owner `carmen@demo.kasambahai.local` and enrolls demo helpers through the QR functions. A production SMTP sender, a hosted Supabase project, a web host and real phones are all still missing.

## Preserve boundaries

Unchanged from before: QR is enrollment, not login; review defaults off; Paid is a record, not a transfer; helpers see only their own and explicitly shared records; no AI, payroll, offline queue or store release.
