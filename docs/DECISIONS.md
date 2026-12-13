# Architecture decisions

Revision 2, 8 October 2026. Selected design defaults are not implemented facts.

| ID | Decision | Status and rationale |
| --- | --- | --- |
| ADR-001 | Full reference in Phase 1 | Supersedes chores-only first release; user explicitly requested all depicted features |
| ADR-002 | Mobile-first; latest Expo/React Native recommendation | Platform chosen 11 Dec 2026: Expo web build only, browser-only (ADR-028); iPhone frames do not establish public store scope |
| ADR-003 | TypeScript and proposed Supabase backend | Not provisioned; original Next.js-only assumption superseded |
| ADR-004 | Modular application plus bounded jobs | Avoid premature microservices |
| ADR-005 | Workspace + per-record permissions | Needed now for finances, pantry and child records |
| ADR-006 | Separate definitions/occurrences/submissions/reviews | Preserve recurrence and correction history |
| ADR-007 | Optional review_required, default false | Supersedes absolute no-review-state plan; implements Needs Review without universal approval |
| ADR-008 | Camera and gallery permitted | Consistent with upload requirement; no truth guarantee |
| ADR-009 | Phone OTP recommendation | Superseded by ADR-028 (11 Dec 2026): no SMS or phone login; owners sign in with an emailed 6-digit code (link is secondary). No custom weak PIN login still holds |
| ADR-010 | In-app inbox plus platform-specific push | Exact adapter selected with platform; private notification text |
| ADR-011 | Phase 1 online save; Phase 2 durable offline | Explicit unsaved/queued/conflict states |
| ADR-012 | Separate chores, child events, attendance, expenses and payroll | No task-derived deductions or attendance |
| ADR-013 | Phase 1 expense revisions/settlements; later cash ledger | Receipt reimbursement now; advanced float is Phase 3 |
| ADR-014 | AI suggestions only in later phases | No employment/clinical decisions or automatic writes |
| ADR-015 | Owner QR -> name/mobile -> dashboards | User-defined flow kept; mobile number is now optional contact only and OTP is dropped (ADR-028) |
| ADR-016 | Manual pantry quantities, units and thresholds | Purchase/restock explicit and idempotent; no hidden receipt/meal deduction |
| ADR-017 | Basic five-tab Kids module | Owner-entered information, explicit sharing, no medical/school integrations |
| ADR-018 | PHP 5,000 offer retains expanded basics | Price reduced by user on 10 October 2026; scope unchanged; no invented schedule/support |
| ADR-019 | Shared definitions for all dashboard counters | Reference samples inconsistent; production data/query is authoritative |
| ADR-020 | Pure white page and light aquamarine actions | Owner decision on reviewing the style tile, 13 November 2026. Supersedes the cream/burgundy wording in CR-12, M12 and UX.md; pastel module tiles, rounded cards and tab navigation are unchanged. Values and contrast evidence: `docs/design-tokens.css`, `tests/domain/tokens.test.ts` |
| ADR-021 | Visual direction "Agos" replaces "Kalendaryo" | Owner rejected the first build as flat and dated, then chose Agos from three sketches (13 November 2026). Greeting, day ring, day timeline, borderless tinted surfaces, floating menu; Bricolage Grotesque replaces Encode Sans Condensed. Function, data and permissions unchanged. Evidence: `direction-board.html`, `style-tile.html`, `docs/project-brief.md` |

Record replacement rationale, migration impact, affected specs and evidence when changing decisions. No legal rates, exact package versions, native distribution commitment or delivery deadline is established here.

### ADR-022 — Validate retries and required versions (15 November 2026)

Enforce existing concurrency and idempotency invariants below the UI. Null expected versions are conflicts; matching retry keys do not authorize changed actors or business details. Preserve history and public function signatures through forward migrations. Evidence: domain money/quantity tests and database pantry/expenses/command-validation tests. This changes validation, not the approved design or commercial scope.

### ADR-023 — Explicit effective date in the chore editor (17 November 2026)

Match the existing owner-facing today-onward promise by passing the household date to update_task. Keep the server default and validation unchanged; no migration is required. This resolves same-day one-time edits being rejected under the next-day default. Existing occurrence-history protections remain. Evidence: browser same-day edit and command-validation regression test; workflow specification updated.

### ADR-025 — Calm pass on the Agos look (29 November 2026)

On John's critique, the shell becomes a fixed, labelled bottom bar instead of a floating dark pill; the dashboard hero becomes a short pale panel; all type is Hanken Grotesk; functional icons are one outlined family and the approved household illustrations are decorative only; buttons are soft rectangles with a tinted variant for header actions; pantry status sits at the row's top right. This supersedes ADR-021's floating menu, full-bleed hero, Bricolage display face, pill buttons and finish burst. ADR-020's palette stands, with a lavender Helpers tile and a translucent accent wash added as tokens. No API, schema, permission or business-rule change. Details and reasons: `docs/project-brief.md`, "Calm pass". Evidence: typecheck, lint, token sync and harness screenshots in `output/design-preview/ui-pass-2026-11-29/`; signed-in and device QA pending.

Addendum (29 November 2026, after the design critique and independent review). The bar stays docked and labelled. When large text or zoom makes the tabs wider than the bar, it scrolls sideways instead of cutting labels, and a quiet arrow column marks each end with more tabs; with all tabs in view nothing changes. Home tiles share one layout and stack once the text is large. Full-width link rows stack their icon and arrow above the words when narrow. Pantry rows wrap by available space. The `tint` edge is 70% (3.3:1 on white). Reduced motion is read before animating and covers screen, sheet and photo fades. Three filled icons became outlines. Details: `docs/project-brief.md`, "Follow-up fixes". Checked with token sync, typecheck, lint and a synthetic web preview (180, 320 and 360 CSS px; large text simulated on the web only); not checked on a device or with a screen reader.

### ADR-024 — Helper pantry creation by category (28 November 2026)

An owner may allow an active helper to add items to a shared category and set initial stock. Update permission remains a separate choice. The forward migration defaults existing grants to creation disabled and preserves the six-argument grant command. A helper replay requires current create permission and visibility of the active item. John approved household-wide active-name uniqueness and its residual name-availability inference risk. Helper conflicts disclose no item details.

### ADR-026 — Katuwang Seal brand mark in the app (30 November 2026)

John approved logo Concept C, the Katuwang Seal; Neon built the production kit in `assets/branding/` (see its `README.md`). The app uses it in the fewest places that name the product: the Expo launcher icon, Android adaptive foreground, native splash image and web favicon point straight at `assets/branding/app-icons/` (the older `assets/images/` files are left in place, unused); the Welcome screen shows the horizontal lockup instead of the "KasambahAI" text label; the start loader ("Opening KasambahAI") shows the seal, matching the native splash. Signed-in dashboards, the QR invite and every other screen stay unbranded, so the mark is never chrome. The lockup is drawn with `react-native-svg` from the kit's exact paths (`src/ui/brand.tsx`), cropped to the drawn mark so the seal sits on the text column and scaled down to fit a narrow column. It is never animated. Web metadata adds a description and a white `theme-color` matching the white page. No token, palette, font, route, API, schema or permission change. An Unslop polish pass (light mode) found only one other sign: an exclamation mark in the helper's done title, now "Tapos na. Salamat.". Evidence: `output/design-preview/logo-integration-2026-11-30/`.

### ADR-027 — Katuwang Daylight visual treatment (30 November 2026)

Supersedes only the visual treatment of ADR-025 (the pale hero, white page with grey slab cards and small corner objects). On John's critique that the app felt empty, dull and wasteful of space, signed-in screens use a sunlit `#F5F8FA` canvas with white hairline cards, one deep-teal focal hero per dashboard, richer module colours with their own deep inks, a grouped one-line attention card, Bento module tiles with one figure each, and original household illustrations from the asset pack placed by purpose (`src/ui/art.tsx`). Motion runs on Reanimated: press scale, one first-mount fade-and-lift, growing week bars and a success mark, never looping, all off under reduced motion. Welcome gets a household scene and three story cards with the QR and sign-in actions pinned; a first-run video was rejected for cost, accessibility and helper friction. ADR-025's non-visual requirements stand: docked labelled bottom bar, one outline icon family for controls, Hanken Grotesk only, status always in words, light mode, 520 max width, 48/56 tap floors, sideways Chores filters and pantry status at the row's top right. Illustrations stay decorative and hidden from screen readers; Kids Medicine, photo proof, receipt review and confirmation sheets stay art-free; people are shown as monograms, not drawn portraits. ADR-026 (Katuwang Seal placement) is unchanged. Evidence: typecheck, lint, token check and web export; browser and device QA pending.

Amendment (30 November 2026, John's feedback that the Home header read too small and the hero cramped): owner Home now has a 24px household name over the date, and a light aqua (`--color-primary-tint`) hero with ink text, the whole house drawing and a white progress inset. The deep-teal hero remains on helper Tasks. No token changed.

### ADR-028 — Browser-only web app with email owners and accountless QR helpers (11 December 2026)

John approved the web-auth change brief (`output/release-readiness-qa/AUTH_WEB_CHANGE_BRIEF.md`); the shared contract is `output/release-readiness-qa/WEB_AUTH_IMPLEMENTATION_PLAN.md`. Supersedes ADR-009 and the OTP part of ADR-015, and settles ADR-002's platform choice.

- **Delivery:** a static single-page web app from `npx expo export --platform web` for phone and desktop browsers. No native build, app-store release or SMS. Six native-only packages (`expo-camera`, `expo-splash-screen`, `expo-sqlite`, `expo-status-bar`, `expo-system-ui`, `react-native-url-polyfill`) were removed after a clean web export.
- **Owners:** sign in with the 6-digit code from the sign-in email, which is the primary action and copy (John chose this on 13 December 2026). The same email keeps a secondary one-time link (PKCE) for recovery and for email-change confirmation. `/auth/confirm` never verifies on page load; it scrubs the token from the address bar and verifies only when the person taps Continue, so mail scanners cannot use the link. Only verified owner email accounts may create a household. Owner email change needs confirmation from both addresses (`double_confirm_changes`); after the first link the app says one more step remains.
- **Helpers:** no email, password or user-facing account. The owner shows a short-lived one-use HTTPS QR (`/join?t=…`, manual code fallback); the helper enters a name, optional role and optional mobile number, and a server Edge Function atomically redeems the code and mints a restricted helper session bound to an internal identity (`actor_type = helper_qr` in server-set app metadata). The phone camera opens the link; the app never asks for camera permission to scan.
- **Revocation and recovery:** turning a helper off, or reconnecting them elsewhere, ends their server session at once. The browser drops a session the server refuses (`not_signed_in`, or `not_found` for a helper session), shows "Access ended on this phone" once, and a one-use **Reconnect QR** from the owner restores only that helper's own membership. A QR scanned while the session is broken is kept for the tab (`sessionStorage`) and used after the start screen re-checks the session.
- **Browser storage:** John chose the static SPA with the Supabase session in `localStorage` over an HttpOnly-cookie backend. Accepted residual risks: same-origin script injection could read the session, and browser privacy eviction (for example iOS Safari) can sign a helper out, which the Reconnect QR covers. Required mitigations: strict CSP and security headers on the host (`docs/OPERATIONS.md` "Web hosting requirements"), `no-referrer`, URL token scrubbing, short production token lifetime, no third-party scripts.
- **QR rate limiting.** Preview and redemption use `CF-Connecting-IP` only under explicit server-side trust. They canonicalize IPv4-mapped IPv6 to the native IPv4 bucket and return HTTP 503 when ingress trust or the client IP is unavailable. The local test opt-in is confined to the CLI runtime and a fixed loopback fixture. Hosted header provenance remains a release gate. [Operations](OPERATIONS.md#local-qr-integration-tests-and-demo-seed)
- **Verification pending.** Fresh-database `npm run test:db`, authenticated live-stack browser flows, hosted SMTP and redirects, and hosting with the required headers still need verification. The server hides a turned-off co-owner's membership, so their account shows no household and cannot create a new one.
