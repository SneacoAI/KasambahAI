# Changelog

## 2026-12-14 — Same-origin QR invitation ingress deployed and verified

- Implemented and deployed the Vercel same-origin proxy (`api/invitations/[action].ts`, commit `c8e7fb3`, Vercel Production deployment `dpl_9EgLTBdsKcTSiLeY71Tc694mczEF` `READY` at `https://kasambahai.vercel.app`) and updated hosted Supabase functions `preview-invitation` and `redeem-invitation` (v3, `ACTIVE`, `verify_jwt=false`, `INVITATION_PROXY_SECRET` provisioned on both platforms, `INVITATION_TRUST_CF_CONNECTING_IP` unset). The existing Postgres rate limits, loopback test mode and browser CSP are preserved. [Release report](output/vercel-deploy/production-qr-proxy-release-REPORT.md) · [Rollout](docs/OPERATIONS.md#production-qr-ingress-rollout)
- Production integration QA passed on `https://kasambahai.vercel.app`: direct unauthenticated POSTs to both Supabase function hosts returned HTTP 403 `invalid_request` with 0 rate-limit consumption; 11 sequential preview requests rotating forged IP headers (`X-Vercel-Forwarded-For`, `X-Forwarded-For`, `X-Real-IP`, `X-Invitation-Client-IP`) returned HTTP 200 `not_found` for 1–10 and HTTP 429 `too_many_attempts` for 11 inside a single `preview_failed_ip` bucket; disposable fixture tests verified valid join preview, join redemption and `helper_qr` session binding, Reconnect QR (`rebind`) redemption and old-session revocation, invalid/expired/used/replayed rejection, single-winner concurrent redemption, and bound helper permissions/household isolation (including blocking an unbound second Auth session), with full cleanup confirmed back to exact baseline counts. Remaining gaps: second-IP rate-limit check (only one egress IP available), `manage-helper-access` and `finalize-attachment` deployment, live Resend SMTP sign-in email delivery, interactive browser UI and real-phone camera QA, and M1–M12 acceptance. [Integration QA receipt](output/release-readiness-qa/production-qr-proxy-integration-qa.md)

## 2026-12-14 — Production QR functions deployed

- Deployed `preview-invitation` and `redeem-invitation` to hosted Supabase and verified the 12 existing migration versions and CORS on both production web origins. Both functions return HTTP 503 while ingress trust is unset, so production QR joining still awaits ingress verification and a live redemption test. [Deployment receipt](output/release-readiness-qa/production-qr-backend.md)

## 2026-12-13 — Production smoke QA of the /join scanner passed

- Documentation-only correction: production smoke QA of `https://kasambahai.vercel.app/join` (deployment `dpl_DYWL5gWV3JABbSKmMmka3HZACPqc`, `dc71e14`) passed, superseding the "camera was not tapped on production" line below. Gemini 4 Hydrogen Medium, headless Chromium, at 390x844, 320x640 and 1280x800: HTTP 200, 0 console, page, network, HTTP >= 400 or CSP errors, no horizontal overflow, scanner and manual code fallback visible. A fake-camera smoke confirmed tap-only `getUserMedia` and Stop camera teardown; without a camera grant the blocked-camera fallback rendered.
- Not verified: QR decode or redemption on production, real phone cameras and whole-app flows. QR redemption stays unavailable until hosted Edge Functions and migrations are deployed and verified.

## 2026-12-13 — QR scanner released to Vercel production

- Documentation-only status correction. The scanner entry below was committed and pushed to `main` as `dc71e14` (`dc71e145192b738dd3ee4044c6289ec9cc1bf27d`) and deployed as Vercel production `dpl_DYWL5gWV3JABbSKmMmka3HZACPqc` (`READY`) at `https://kasambahai.vercel.app`, superseding its "Not committed or deployed" line.
- Production check covered route visibility only: `/join` returns 200 under the unchanged CSP and renders **Scan QR code** with 0 console errors, failed requests or CSP violations. The camera was not tapped on production; a production smoke QA was dispatched separately (superseded: it passed, see the entry above).
- Still not working or not verified: QR redemption (hosted Edge Functions and migrations not deployed or verified) and real phones.

## 2026-12-13 — In-browser QR scanner on /join (released as `dc71e14`, see above)

- John asked for the missing scanner after seeing `/join` offered only manual code entry. `/join` now has an explicit-tap **Scan QR code** inline camera (`src/features/join/QrScanner.tsx`, `src/domain/qr-scanner.ts`):
  - Asks for video only, rear camera preferred.
  - Reads the owner's existing invite QR with the browser's `BarcodeDetector`, or the pinned `jsqr` 1.4.0.
  - Hands the token to the existing `/join-confirm` step; scanning never redeems.
  - Turns the camera off on success, Stop camera, any error, page hide and leaving the screen.
  - Returns keyboard focus to the scan button after Stop or an error.
  - Keeps manual code entry. CSP unchanged. ADR-028 addendum.
- Shared `Button` accepts an optional `ref`; existing callers are unchanged.
- Checks: `npm run check` passed with 209 domain tests (28 new in `tests/domain/qr-scanner.test.ts`), and the web export passed. The new `npm run qa:scanner` (`scripts/qa/qr-scanner-camera.mjs`) passed 14/14 against the export, under the production CSP, with a fake camera. It is reproducible on any machine with Chrome or Edge, and failed as expected when the stopped-unexpectedly message was reverted.
- Not verified: real iPhone Safari and Android Chrome, the browser `BarcodeDetector` path, in-app WebViews, screen-reader announcements and 200% text. Not committed or deployed.

## 2026-12-13 — Vercel production web deployment (Hobby; hosted backend incomplete)

- Public address changed to `https://kasambahai.vercel.app`: attached the free `kasambahai.vercel.app` domain to project `kasambahai` (no purchase), set Production `EXPO_PUBLIC_APP_URL` to it, set hosted Supabase Auth `site_url` to it with `/auth/confirm` allowed on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app`, and redeployed commit `864bda9` as `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL` (`READY`). `https://project-k11e4.vercel.app` stays attached to the same deployment. Both return 200 and render in headless Chromium with 0 console/CSP errors; no email was sent and no records were created.

- Deployed the static web app from commit `864bda9` (`864bda9232121215c7cc930df7e6bcde61043427`) on GitHub `SneacoAI/KasambahAI` `main` to Vercel project `kasambahai` (personal Hobby plan, free `*.vercel.app`, no custom domain): public app URL `https://kasambahai.vercel.app` (the first address `https://project-k11e4.vercel.app` stays attached), production deployment `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL` (`READY`), Node `22.x`, Production env keys `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `EXPO_PUBLIC_APP_URL` set (Preview unset), and hosted Supabase Auth `site_url` updated to `https://kasambahai.vercel.app`, with `/auth/confirm` allowed on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app`.
- Unauthenticated HTTP and headless-Chromium checks passed on `/`, `/welcome`, `/sign-in`, `/join`, and `/auth/confirm` (HTTPS 308 redirect, 404 on missing assets, all five security headers and `Cache-Control: no-cache`, 0 console/CSP errors, no `service_role` secret or `127.0.0.1:54321` in bundles). Evidence: `output/vercel-deploy/REPORT.md`.
- Incomplete production backend (not deployed/verified): no DB migrations or Edge Functions were deployed (QR join, helper access management, and photo finalization are blocked until all four Edge Functions are deployed; keep `INVITATION_TRUST_CF_CONNECTING_IP` disabled/unset); hosted migration completeness, Auth templates/settings, live sign-in email via Resend SMTP, authenticated browser flows, and device/phone QA remain unverified. Supersedes the earlier same-day "not deployed" linkage entry below. See [Operations](docs/OPERATIONS.md#vercel).

## 2026-12-13 — Vercel project linked to GitHub (superseded by deployment above)

- Operational/documentation update, no code or config change: John chose Vercel on the personal Hobby plan for a personal project, using the free Vercel-provided `*.vercel.app` URL with no custom domain. Vercel project `kasambahai` (`prj_iGqdS4Zy0P6f5Cu4vKRJaijoIqQa`, dashboard URL `https://vercel.com/sneaco-ai/kasambahai` — not the public app URL) is linked to GitHub `SneacoAI/KasambahAI` on branch `main`, with no production deployment (exact `*.vercel.app` hostname unknown until verified after first deployment), no environment variables, domains, or dashboard build settings configured, and no billing or other projects changed. GitHub `origin/main` remains at `567dd7b`; `vercel.json`, `.vercelignore`, and uncommitted local edits are not on GitHub yet. First-deployment prerequisites are recorded in [Operations](docs/OPERATIONS.md#vercel).

## 2026-12-13 — Hosted Supabase Auth SMTP configured with Resend

- Operational change, no code or test change: the existing hosted Supabase project (SneacoAI/KasambahAI, ap-south-1) has Auth custom SMTP enabled through Resend, sending as `KasambahAI <no-reply@ocpickleball.center>` (`smtp.resend.com`, port 465, username `resend`, send-only API key scoped to `ocpickleball.center`; key value not recorded). The saved settings were reloaded and persisted. Not live-delivery-tested: no email was sent, and production OTP delivery still needs one controlled test email. This supersedes the earlier note that no SMTP is set. See [Operations](docs/OPERATIONS.md#hosted-auth-email-resend-smtp).

## 2026-12-13 — Emailed 6-digit code is the primary owner sign-in

- John chose the one-time code as the main owner sign-in. `/sign-in` now says "Email me a sign-in code" and the second screen leads with the 6-digit code field and a "Sign in" button. The sign-in and signup emails (`supabase/templates/magic_link.html`, `confirmation.html`) show the code first and keep a secondary backup link. `/auth/confirm` is unchanged in behaviour (still verifies only after a tap, still used for email-change confirmation); its wording now points back to the code. `requestOwnerMagicLink` was renamed `requestOwnerSignInCode`. Not changed: single-owner model, verified-session gate, helper QR flow, double-confirmed email change. No tests were run. Production delivery still needs a KasambahAI-authorized verified sender domain and Supabase SMTP configuration; none is set.

## 2026-12-11 — Browser-only web app: email owners, accountless QR helpers (ADR-028)

- Owner Home's "Add your first helper" card and its screen-reader label now say helpers scan the QR code, enter their details and join; the stale number-verification wording is gone. [Receipt](output/release-readiness-qa/home-helper-copy-fix.md)

- Local B1 database tests keep the isolated Docker bridge during automatic reset, exercise pantry locking with a real QR helper session, and verify untrusted-origin refusal through local Kong. QR test invitations are revoked at test exit. The local DB suite passed 111 tests with one optional test skipped. [B1 verification](output/release-readiness-qa/b1-db-test-fixes-verification.md)

- The helper revocation test now sends the old access token directly to Auth and verifies rejection. The full local DB suite passed with the new assertion. [Verification](output/release-readiness-qa/revoked-access-token-test-fix.md)

- Delivery is a browser-only web app; no SMS, phone sign-in, native build or app store. Owners sign in with an email link or 6-digit email code; `/auth/confirm` verifies only after a tap. Helpers join through an HTTPS QR link or manual code, enter a name with optional role and mobile number, and get a restricted server-minted session. Owners can show a one-use Reconnect QR for a helper. Backend: migration `20261211000100_web_auth.sql`, Edge Functions `preview-invitation`, `redeem-invitation`, `manage-helper-access` and hardened `finalize-attachment`, email templates, email-only `supabase/config.toml`. The phone and verify screens and the SMS config were removed.
- Independent review fixes (`output/release-readiness-qa/web-auth-independent-review.md` #1, #2, #4–#6): a helper session the server refuses (`not_found` after access was turned off or moved to another phone) is now dropped on the browser and shows "Access ended on this phone" once; a QR scanned while the session is broken is kept for the tab instead of being lost when the address bar is cleared; the unreachable "inactive membership" state was removed and `/inactive` now serves the access-ended notice. The first link of a two-step owner email change now shows "One more step" (the installed auth client returns no user and no session for it). New `src/domain/auth.ts` with tests for owner email rules, the internal helper domain, email-change response shapes and helper revocation recovery.
- Removed unused `expo-camera`, `expo-splash-screen`, `expo-sqlite`, `expo-status-bar`, `expo-system-ui`, `react-native-url-polyfill` and the unused `supabase/functions/finalize-attachment/deno.json`. Documented `EXPO_PUBLIC_APP_URL` and hosting-neutral web security headers and CSP (`docs/OPERATIONS.md`, `docs/SECURITY_PRIVACY.md`); no host is chosen or configured.
- QR preview and redemption now require explicit trust in `CF-Connecting-IP` and return HTTP 503 when trust or a usable address is missing. IPv4-mapped IPv6 shares the native IPv4 bucket. DB tests and demo seeding use a fixed loopback fixture with a temporary local Edge session. Hosted ingress provenance remains a release gate. [Hardening report](output/release-readiness-qa/web-auth-final-hardening.md)
- `npm run check` passed with 159 domain tests. An earlier web export passed with the `no-referrer` meta and no service credentials. Fresh-database tests, live authenticated browser flows, CSP checks, and hosted verification remain pending. [Frontend fixes](output/release-readiness-qa/web-auth-frontend-fixes.md)

## 2026-11-30 — Owner Home “Around the house” tile art

- Module drawings are whole and larger in their own space: above the words on phones (72px, 64px under 360px wide), beside them on wide tiles (80px). Cards are taller on phones and unchanged in the usual desktop state.
- Words use the full tile width, ending the mid-word breaks at 320px; long peso totals step down in size to stay on one line.
- Evidence and gaps: `output/design-preview/katuwang-daylight-build/home-module-tile-art-receipt.md`.

## 2026-11-30 — Owner Home header and hero refinement

- Household name is now the 24px heading over the date, level with the inbox and account controls, which drop below it on very narrow or zoomed layouts.
- Owner hero is a light aqua card: ink headline, whole (no longer cropped) house drawing, and the progress ring and summary on a white inset. Helper Tasks keeps the teal hero.
- Evidence and gaps: `output/design-preview/katuwang-daylight-build/home-header-hero-receipt.md`.

## 2026-11-30 — Katuwang Daylight review fixes and chosen art pack

- Art: John chose Neon's Tahanan Cutout pack; `src/ui/art.tsx` now imports `src/ui/household-illustrations.neon-compare.tsx`. Sol's pack stays as an untouched baseline. Welcome now shows Neon's people-free A01, the Sunlit Doorway & Entryway Nook, sized to the column but capped at about 28% of the screen height so short phones keep the headline and first story card above the pinned buttons.
- Independent review fixes (`output/design-preview/katuwang-daylight-review/review.md` #1–#12): hero house moved top-right so status text never crosses it; Expenses month card art hides at large text or narrow width and the words keep 92pt clear; the attention card keeps keyboard focus outlines visible, stacks on narrow layouts and gives every row the same 60pt minimum; Welcome no longer animates the Katuwang Seal; `Reveal` never starts invisible (opacity 85% to 100% with a 10px rise), bars start at a third of their height and the success mark is always visible; Welcome story-card art and Home side art step aside on narrow or zoomed layouts; smaller module-tile and child-card art with clear room for figures and the footer; equal-height paired cards; week bars announce `checked`; Add helper shows only beside a single helper; helper card scroller keeps focus outlines; `OptionCard` press scale respects reduced motion.
- Re-review fixes: controls on the teal hero (helper "Next" card) use a white focus ring (`focusOnHero`, 6.2:1) instead of the ink ring (2.8:1 on teal); the duplicate hero "Try again" on owner Home was removed (the error banner below keeps it); module tiles drop their corner art, and the room kept for it, on narrow or zoomed layouts as well as at large text. Neon's pack now namespaces its SVG ids per instance. The contrast assertions briefly added to `tests/domain/tokens.test.ts` were removed again, since tests were not requested. Removed unused `artHeight` and `--color-hero-deep`. Doc drift in `AGENTS.md`, `docs/project-brief.md` and `docs/design-tokens.css` corrected.
- Checks: `npm run tokens -- --check`, `npm run typecheck`, `npm run lint` and `npx expo export --platform web` passed. No tests run; no browser or device QA in this pass.

## 2026-11-30 — Katuwang Daylight whole-app redesign (ADR-027)

- Tokens: sunlit `#F5F8FA` canvas behind white hairline cards; deep-teal hero pair (`--color-hero*`); `--color-control-edge` for inputs and option cards; livelier module colours (chores aqua, expenses marigold, pantry leaf, kids sky, helpers lavender, each with its own deep ink at 7.6:1 or more); status tints stepped apart from module fills; display 30px in Hanken Grotesk ExtraBold (800, already installed, now loaded); `--motion-reveal` 320ms and `--motion-stagger` 35ms.
- Original illustrations from the separate asset task (A01–A29 in `src/ui/household-illustrations.generated.tsx`) are placed by purpose through new `src/ui/art.tsx`: Welcome scene and story cards, hero house, Home module tiles, all-clear, empty receipts, helper joined, offline error and nine pantry category marks. Portrait avatars A11–A16 are deliberately unused; people keep tinted monograms.
- Welcome: lockup, household scene, headline, three sideways story cards and the QR / sign-in buttons pinned in thumb reach. No video, no autoplay.
- Owner Home: compact header with date, deep-teal hero with aqua ring and cropped house, one grouped "Needs attention" card (one line per row, longer advice as the screen-reader hint), helper cards with an Add helper shortcut, Bento module tiles with one bold figure each, and a "Lately" card with module-coloured icons. Helper Tasks: teal hero with a white "Next" card and Open button.
- Chores and helper Tasks: white chore cards with a red or amber left edge for anything needing someone; filters keep scrolling sideways and gain outline icons. Expenses: marigold month card, a two-up "to review" / "approved, not paid" pair replacing two stacked rows, category tiles and right-aligned amounts with the status under them; My claims keeps only the helper's own figures. Pantry: category marks on every row (status tint when low or out), cart tiles on the shopping list, "Bought lately" card. Kids: sky child card (art hidden on Medicine), tab icons, time tiles on schedule rows, private/shared badges on notes; helper Kids adds a today summary and "Shared by the owner" badges. Invite: teal "Scan to join" band on the QR card and the doorway art when a helper joins.
- Motion (`src/ui/motion.tsx`, Reanimated on the UI thread): press scale on cards and tiles, one fade-and-lift on first mount of Welcome and dashboard blocks, week bars that grow once, a spring-in success mark. Nothing loops; reduced motion shows the end state.
- Unslop light polish after the first working build: 4px-grid paddings, chip icons in muted ink, critically damped springs, bars scale instead of animating height.
- Checks: `npm run tokens -- --check`, `npm run typecheck`, `npm run lint` and `npx expo export --platform web` passed. No tests added or run; no browser, device or screen-reader QA yet.

## 2026-11-30 — Katuwang Seal brand mark and Unslop polish

- App icon, Android adaptive foreground, splash image and web favicon now use the approved Katuwang Seal kit (`assets/branding/app-icons/`). Web adds a description and a white theme colour.
- Welcome shows the horizontal lockup in place of the plain "KasambahAI" label; the start loader shows the seal. Drawn from the kit's own paths in `src/ui/brand.tsx`, cropped to align with the text column and scaled down to fit narrow screens. No animation; signed-in screens stay unbranded.
- Unslop light polish: the helper's done title reads "Tapos na. Salamat." (no exclamation mark). Nothing else in the Calm pass needed changing.
- Checks: `npm run typecheck`, `npm run lint` and `npx expo export --platform web` passed. Headless Chrome renders at 360, 1280 and 180 CSS px with no console errors or horizontal overflow. Not checked on a device, a native build or with a screen reader. Evidence: `output/design-preview/logo-integration-2026-11-30/`.


## 2026-11-29 — Calm pass follow-up (design critique and independent review)

- Tab bar (`src/ui/TabBar.tsx`): labels are never cut off. When a word outgrows its equal share (large text, browser zoom), that tab widens and the bar scrolls sideways; the selected tab stays in view. Only then a small muted arrow column with a hairline marks each end that has more tabs, and a tap on it scrolls that way; the bar carries a "Swipe sideways for more tabs" hint. With all tabs in view there is no arrow. Tab side padding grows slightly with text size.
- Home tiles (`ModuleTile`): one layout (art top right, label, detail, status pill at the bottom); the basis is 120 × text size (up to 2×), so a pair stacks before a word breaks. Home tile rows may wrap.
- `LinkRow`: below 260pt at the person's text size, the icon and arrow sit on their own line above the words.
- Pantry rows wrap by available space instead of at 130% text. Date tiles run to the screen edges, keep one width that grows with text, and scroll a chosen or focused date into view.
- Large text inside buttons, tiles and radios no longer announces as a heading. "due Tue, Dec 1" keeps its capitals.
- Reduced motion is read before anything animates and now also skips the screen, sheet and private-photo fades.
- Outline icons replace `cash-clock`, `cash-check` and `image-broken-variant`; times and ₱ amounts in rows and tiles use aligned digits.
- Token: `--color-primary-edge` 40% → 70% (3.3:1 on white).
- Checks: `npm run tokens -- --check`, `tsc --noEmit` and `expo lint` passed. A synthetic web preview (removed afterwards) was rendered at 180, 320 and 360 CSS px, with large text simulated on the web at 1.6× and 2×. No tests run. Not checked on a device, with a screen reader or on signed-in screens. Receipts: `output/design-preview/ui-pass-2026-11-29/followup-receipt.md`, `linkrow-fix-receipt.md`, `review-fixes-receipt.md`.

## 2026-11-29 — Calm pass on the UI (John's critique)

- Replaced the floating dark tab bar with a fixed bottom bar: outlined icon and word on every tab, pale indicator and deep-teal label for the selected tab (`src/ui/TabBar.tsx`).
- Shortened the dashboard hero to one pale panel with the hello, the day in one line, a small house illustration and a 56px ring; removed the full-bleed aquamarine block and the pastel burst.
- Moved all type to Hanken Grotesk (semibold labels, aligned digits on titles); Bricolage Grotesque is no longer loaded. No package added.
- Unified functional icons on outlined MaterialCommunityIcons; added the approved household illustrations (`src/ui/illustrations.tsx`) to the hero, Home module tiles and the Home all-clear line.
- Pantry rows put the stock status at the top right above the right-aligned amount (`StockRow`).
- Buttons are soft rectangles; header actions use a new translucent `tint` variant ("Add chore", "Add", "Add child").
- One-time date selection uses equal date tiles (`DateTiles`) in the chore form and Kids planning; day-grouped lists share one 8/16px rhythm and dated headings.
- Tokens: Hanken display, sizes 28/36/24, lavender Helpers tile, accent wash and edge (`docs/design-tokens.css`, regenerated `src/theme/tokens.ts`).
- Checks: `npm run tokens -- --check`, `tsc --noEmit` and `expo lint` passed. A temporary Expo web harness with synthetic data rendered Home, helper Tasks, Pantry, Chores Upcoming and the date tiles at 360×800 and 1280×900 with no console errors and no horizontal overflow; the harness was removed. Test suites were not run (not requested). Signed-in screens, devices, screen readers and 200% text remain unverified.

## 2026-11-28 — Helper pantry creation

- Added an owner-managed category create permission, separate from update access. Existing grants default to creation disabled. The six-argument grant command preserves an existing category create flag when updating access and clears it on revoke.
- A permitted helper can add an item with initial stock. The item, initial adjustment and audit event record the helper as actor. Retries recheck permission and active-item visibility. Name collisions return a generic helper conflict.
- Integrated owner category access controls and exposed creation to helpers in permitted categories. Migration `20261128000100` is applied to shared local development Supabase.
- `npm run check` passed all 80 domain tests. The original disposable pantry DB suite passed 18/18 and the follow-up passed 19/19 with the create-versus-revoke regression. Independent review returned Ship with no must-fix findings.
- Desktop Expo web QA passed with verified browser tooling. The owner archived the sole synthetic item and removed its newly created category grant in the UI, preserving audit history. Physical-device QA is pending.

## 2026-11-28 — Owner Home “Needs attention” section

- Owner Home now lists everything waiting on the owner in one “Needs attention” section, showing only nonzero rows: reported chore problems (opens Chores › Today, which also keeps earlier open work), chores to review (Chores › Needs review), expenses to review with their pending total (Expenses › Pending) and chores still open from earlier days (Chores › Today). The earlier-days count leaves out blocked and needs-review chores so nothing is counted twice. When every source has loaded and is empty, it says nothing needs the owner.
- The Home hero now speaks only about today's chores; its review and problem buttons moved into the new section. Approved-but-unpaid expenses stay on the Expenses tile and screen, not in the section.
- Expenses accepts a `filter` route parameter (`all`, `pending`, `approved`, `paid`) in the same pattern as Chores: the linked filter applies on arrival and a tapped chip wins until Home sends a different one. Helper “My claims” keeps its default.
- Changed only `src/app/(owner)/home.tsx` and `src/features/expenses/ExpensesScreen.tsx`. No API, schema, permission or styling-system changes. Checked with `tsc --noEmit` and ESLint on both files (both clean); no tests added or run and no live app QA. Uncommitted.
- Review follow-up (same day): the problem, review and earlier-days counts now come from the owner's loaded chore list, the same rows Chores shows, instead of the all-time server summary. Problems on future chores open Upcoming (Today when any are today or earlier, with the upcoming number in the row text). For the owner only, chores older than the 30-day window that are still open (to do, blocked, waiting for review, sent back) are now also loaded, newest first, capped at 200 (`OLDER_OPEN_LIMIT`), so they stay in Home and Chores; the main window keeps its existing 500-row cap, and helper lists are unchanged. Chores and Expenses now keep the filter in the route (`router.setParams`), so a Home link always applies even after the owner picked another chip; “See all for today” sends `today` explicitly. Edited `home.tsx`, `chores.tsx`, `ExpensesScreen.tsx`, `src/features/chores/data.ts` and `src/lib/api.ts` (new client read on the same table and RLS; no backend change). `tsc --noEmit` and ESLint on those five files passed; no tests run, no live QA.

## 2026-11-28 — UI/UX revamp (Look A) and optional-photo copy

- Applied the John-approved Look A (token-identical Agos), with 100% as the reference text size and one horizontally scrolling Chores filter row, across shared UI and Owner/Helper Home, Chores, chore forms and detail, Expenses, Pantry and Kids.
- Changed the optional-photo subtitle to “A photo is optional. Tap here to add one.” (Anti-Slop finding #2; #1 and #3 not applied).
- No API, route, schema, auth, permission, token or business-rule changes in this revamp.
- Reported checks before the copy change: `npm run check` (token sync, typecheck, lint, 80/80 domain tests), web export and `/welcome` load with no console or network errors. After it: lint on the edited file and typecheck only. Signed-in screens, devices and accessibility QA remain unverified. Uncommitted and not deployed.

## 2026-11-17 — Owner/helper CRUD verification

- Fixed same-day chore editing by passing the household effective date explicitly; added a database regression preserving the existing occurrence ID.
- Preserved Kids form inputs on failures, placed error feedback inside sheets, and guarded overlapping save/archive/remove commands.
- Corrected chore submission-history and archive wording.
- Verified main child, chore, account, inbox and QR cancellation flows across separate local owner/helper sessions; updated the evidence report and handoffs.
- Passed 80 domain tests and 2 command-validation database tests, typecheck, lint and token checks. No database reset or deployment.

## 2026-11-16 — CRUD form and retry fixes

- Verified additional expense and child profile browser workflows; recorded precise results in the CRUD report.
- Added retryable error states for Kids schedule and note reads instead of presenting failed reads as empty.

- Fixed invalid custom-date fallback in expense/chore forms and displayed existing custom dates.
- Kept failed shopping purchases open with the same retry key; guarded simultaneous purchase actions and surfaced shopping read errors.
- Corrected pantry category-sharing instructions and uncertain expense-save feedback.
- Recorded actual pantry UI evidence and the stopped-Docker blocker in `docs/CRUD_VERIFICATION.md`; remaining click-through checks are pending.

## 2026-11-15 — Logic validation and retry fixes

- Reject ambiguous money/quantity input and align quantity limits.
- Reject missing chore versions, submission IDs and review decisions.
- Check actor and request details on stock, purchase, payment, chore submission and issue retries; enforce current stock-update permission.
- Add three local migrations and regression assertions. Check suite passed (80 domain tests); 42 selected database tests passed without resetting demo data.
- Reconcile current memory and handoffs; preserve release/device verification gaps.

## 2026-10-10 - Price revision

- Reduced the current offer from PHP 7,500 to PHP 5,000 at the user's request, with all expanded Phase 1 features retained.
- Updated the PDF source/generator and current planning/memory references; archived the previous offer.

## 2026-10-08 - Revision 2: client visualization

- Recorded detailed six-screen analysis and V01-V33 requirement mapping.
- Expanded PHP 7,500 first-release scope to basic Home, Expenses/Reimbursements, Pantry/Shopping, Kids and restricted helper account alongside QR/chores.
- Added optional chore review, deterministic expense/spending rules, stock/restock transactions, child-record permissions and bounded Medicine behavior.
- Revised affected planning/memory files; retained advanced float, payroll, offline, AI and store publication as later work.
- Preserved the source reference and archived the old offer PDF; revised client PDF/source and generator with the expanded scope.
- Verified the revised three-page PDF visually and structurally; audited 28 Markdown files and complete V01-V33/M1-M12 coverage. Application implementation remains unstarted.

## 2026-10-08 - Earlier scope (superseded where noted)

- Created and visually verified a two-page client offer PDF for PHP 7,500, covering initial features, QR onboarding, scope exclusions, and arrangements to confirm. No signature section. Kept editable offer text and a PDF generation utility.

- Revised onboarding specification: owner-generated QR, helper-entered name/mobile, proposed phone verification, automatic household joining, and synchronized owner/helper dashboards. Updated data/API/UX/testing and memory documentation.
- Recorded app-store interest and the latest Expo/React Native recommendation as a pending platform choice; the original PWA architecture is not a finalized native specification.

- Created the KasambahAI product, MVP, architecture, six-phase roadmap, data model, workflows, API contracts, UX, security, testing, and operations specifications.
- Documented later petty cash, payroll, and AI boundaries.
- Added shared coding-agent instructions and durable project/session memory.
- Application implementation has not started; no services were provisioned or deployed.

## 13 November 2026 — implementation started (slice 1A, partial)

- Scaffolded Expo SDK 58 / React Native 0.88 / TypeScript app with pinned dependencies and lockfile; local Supabase stack.
- Added database foundation: identity, QR invitations, private media, chores, with RLS and command functions.
- Added domain rules and 47 database authorization/transaction tests (passing locally).
- Added design brief, research, reference register, tokens and style tile (unreviewed).
- No screens yet; the app does not run.
- Style tile reviewed by the owner: palette changed to a pure white page and light aquamarine actions (ADR-020). Token `burgundy` renamed `primary`; added `primary-ink` for text and thin marks. Icons regenerated. 66 domain/token tests, typecheck and lint pass.
- Built the slice 1A screens (accounts, QR joining, chores, helper dashboard, Helpers, inbox, account) on Expo Router. The app now runs.
- Walked one owner-and-helper journey in a browser on the local stack, including a forced photo-upload failure and retry, a redo and an approval. Fixed four issues found: unnamed filter chips, a stale field error on the chore form, redundant upload-failure wording, and the owner's row label for review.
- Owner rejected the first look as flat and dated and chose direction "Agos" from three sketches (ADR-021). Rebuilt tokens, shared components, dashboards, welcome screen and style tile; Helpers became an owner tab; Home now calls out open work from earlier days.

## 14 November 2026 — remaining Phase 1 modules

- Owner approved the Agos look and deferred further design changes.
- Added Expenses and reimbursements, Pantry and shopping, Kids, the integrated Home tiles, inbox links for every notification kind, and in-app reminders. Helpers now have four tabs (Tasks, Claims, Pantry, Kids); the owner has five.
- Added 41 database tests (88 total) and money, quantity and greeting domain tests (78 total). Database test files now run one at a time.
- Added `npm run demo:seed` to fill the local stack with a made-up household through the app's own commands.
- 15 November 2026: clicked through expense review and payment, pantry update and restock, and Kids sharing and acknowledgment in a visible browser. Fixed a cut-off tab label, a misplaced validation message and one unclear sharing label.

## 15 November 2026 — handoff

- Added `HANDOFF-CHATGPT.md`, a self-contained handoff for another AI assistant or engineer, and corrected the stale opening of `memory/HANDOFF.md`.
