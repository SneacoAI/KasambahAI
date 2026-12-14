# Repository instructions

Read `MEMORY.md`, `memory/PROJECT_STATE.md`, `memory/HANDOFF.md`, `HANDOFF-CHATGPT.md`, [reference analysis](docs/REFERENCE_ANALYSIS.md), [MVP](docs/MVP.md), [decisions](docs/DECISIONS.md), and the active domain specification (`docs/project-brief.md` for design; `docs/CRUD_VERIFICATION.md` for browser click-through status). Newer dated sections in memory/handoff files supersede older October planning text. Latest user directions override these files.

## Scope

Revision 2 Phase 1 includes QR joining, owner Home, Chores, Expenses/Reimbursements, Pantry/Shopping, all five Kids tabs and restricted helper dashboard. All basic modules belong to the user's PHP 5,000 offer. Chores-only scope is superseded.

Expo/React Native/TypeScript with a local Supabase stack is implemented across all seven basic modules locally and is delivered as a **browser-only web app** (ADR-028, 11 Dec 2026): owners sign in with a 6-digit code sent by email (a secondary link in the same email needs a tap), helpers have no user-facing account and join by HTTPS QR link or manual code, and there is no SMS, native build or app-store scope; their local existence does not establish M1–M12 release completion. Advanced cash float, payroll, AI, durable offline sync and public store release remain later. Do not infer bank transfers, school integration or clinical features from tab labels.

## Entry points and layout

- **App runtime**: Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 (`strict: true`; path aliases `@/*` -> `src/*`, `@/assets/*` -> `assets/*`), `expo-router/entry` (`package.json` `main`).
- **Routes (`src/app/`)**: `_layout.tsx` (fonts, SafeArea, React Query, `SessionProvider`, stack) and `index.tsx` (verified-session gate). Owner tabs in `src/app/(owner)/_layout.tsx` (`home`, `chores`, `expenses`, `pantry`, `kids`) and helper tabs in `src/app/(helper)/_layout.tsx` (`tasks`, `my-claims`, `my-pantry`, `my-kids`) use `expo-router/js-tabs` with the fixed bottom `TabBar` (`src/ui/TabBar.tsx`). Detail/flow screens live under `chore/`, `occurrence/`, `expense/`, `pantry-item/`, `kids-event/`, `kids-plan/`, plus `helpers`, `invite`, `inbox`, `account`, and the auth/join routes `welcome`, `sign-in`, `auth/confirm` (secondary email link and email-change landing; verifies only on tap), `join` (QR `?t=` arrival and manual code), `join-confirm`, `setup` (owners only) and `inactive` (shown once after the server ends a helper's session).
- **Application layers**: `src/features/` (module screens/forms), `src/domain/` (pure rules & error mapping; `auth.ts` holds owner-email, email-change and session-ended rules), `src/lib/` (`supabase.ts`, `api.ts`, `media.ts`, `session.tsx`), `src/ui/` (`core.tsx`, `forms.tsx`, `parts.tsx`, `motion.tsx`, `art.tsx`, `brand.tsx`, `TabBar.tsx`; `household-illustrations.neon-compare.tsx` is the chosen generated art pack and `household-illustrations.generated.tsx` the Sol baseline, both owned by their asset tasks; `illustrations.tsx` holds the superseded Calm-pass objects and has no callers), `src/theme/` (`index.ts`, generated `tokens.ts`).
- **Backend (`supabase/`)**: SQL migrations in `supabase/migrations/` (web auth: `20261211000100_web_auth.sql`), Edge Functions `preview-invitation` and `redeem-invitation` (hosted calls authenticated by the Vercel invitation proxy, JWT verification disabled), `manage-helper-access` and `finalize-attachment` (JWT) in `supabase/functions/` with shared code in `_shared/`, email-only auth with local Mailpit (`http://127.0.0.1:54324`) and email templates in `supabase/templates/` (`[auth.sms]` disabled), demo seed script in `scripts/seed-demo.mjs`. The Vercel proxy is in `api/invitations/[action].ts`.
- **Tests (`vitest.config.ts`)**: `domain` (`tests/domain/**/*.test.ts`) and `db` (`tests/db/**/*.test.ts`, guarded by `tests/db/global-setup.ts` to run only against localhost Supabase).

## Verified commands

- **Fast checks (no Docker)**: `npm run check` (runs `npm run tokens -- --check`, `npm run typecheck`, `npm run lint`, `npm test`), `npm run typecheck`, `npm run lint`, `npm test`, `npm run tokens` (regenerates `src/theme/tokens.ts` from `docs/design-tokens.css`).
- **Local stack & DB**: `npm run db:start`, `npm run db:stop`, `npm run db:reset`, `npm run demo:seed`, `npm run test:db` (sequential via `--no-file-parallelism`; resets local DB unless `KASAMBAHAI_SKIP_RESET=1`). Set up the [loopback-only QR test session](docs/OPERATIONS.md#local-qr-integration-tests-and-demo-seed) before DB tests or demo seeding. Do not start Docker or reset local demo data without developer direction.
- **Dev server**: `npm run web` (e.g. `-- --port 8081`; use `localhost` and `127.0.0.1` as separate origins for simultaneous owner/helper browser sessions). The `android`/`ios` scripts still exist but are out of scope (ADR-028).
- **Web export**: `npx expo export --platform web` writes the static single-page app to git-ignored `dist/`. It bundles the environment's `EXPO_PUBLIC_*` values. Use production values for release builds. The app is deployed at `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app` on Vercel project `kasambahai`, Node `22.x`. Pushing to `main` starts a production build. Hosted Supabase has all 12 migrations and both invitation functions. QR joining awaits [proxy rollout and live verification](docs/OPERATIONS.md#production-qr-ingress-rollout). See [Operations](docs/OPERATIONS.md#vercel) for hosting and Auth status.
- Do not run Prettier (no project config).

## UI, icons and design conventions

- **Current direction**: **Katuwang Daylight** (ADR-027, 30 Nov 2026; `docs/project-brief.md` "Katuwang Daylight"), which replaced the visual treatment of the Agos calm pass (ADR-025) while keeping its non-visual rules; do not restyle or re-layout unless asked. Illustrations go through `src/ui/art.tsx`, which imports the chosen pack, Neon's Tahanan Cutout (`src/ui/household-illustrations.neon-compare.tsx`; Sol's `household-illustrations.generated.tsx` is the kept baseline); motion through `src/ui/motion.tsx`. For UI work also apply `C:/Users/johnk/.agents/prompts/ux-design-judgement.md`.
- **Styling & tokens**: No third-party UI component library. Components use React Native `StyleSheet` and read `src/theme/index.ts`. `docs/design-tokens.css` is canonical; edit it and run `npm run tokens` instead of hand-editing `src/theme/tokens.ts`.
- **Typography**: `@expo-google-fonts/hanken-grotesk` only (400, 500, 600, 700 and 800 ExtraBold for display lines and figures, loaded in `src/app/_layout.tsx`; sentence-case labels; carries `₱`). The Bricolage package is still installed but no longer loaded.
- **Icons & visuals**: `MaterialCommunityIcons` (`@expo/vector-icons/MaterialCommunityIcons`) via `Icon` in `src/ui/core.tsx`, outline glyphs only (decorative beside text labels; no icon-only controls); original household illustrations through `src/ui/art.tsx` (decorative, hidden from screen readers; never on Kids Medicine, photo proof, receipt review or confirmation sheets), `react-native-svg` (`src/ui/parts.tsx`), `react-native-qrcode-svg` (`src/app/invite.tsx`), `expo-image`, `expo-image-picker`, `expo-image-manipulator`. `/join` has an explicit-tap in-browser QR scanner (`src/features/join/QrScanner.tsx`: the browser's own `BarcodeDetector` where available, otherwise the pinned `jsqr` 1.4.0; camera only, no WASM and no CSP change; teardown check `npm run qa:scanner`); helpers can still open the QR link with the phone's own camera or type the code (ADR-028 addendum).
- **Accessibility floor**: Light mode only, `maxContentWidth = 520`, 48px minimum / 56px primary tap targets, status always paired with words (never color alone), reduced motion respected (`useReducedMotion`).

## Environment variables (names only)

- **Client (`.env.example` -> git-ignored `.env`, public values only; never put service/secret keys in `EXPO_PUBLIC_*`)**: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, optional `EXPO_PUBLIC_APP_URL` (public HTTPS app address for QR join links; unset locally to use the browser origin).
- **Local DB test flag (`tests/db/global-setup.ts`)**: `KASAMBAHAI_SKIP_RESET` (set to `1` to keep existing local data when running `npm run test:db`).
- **Edge Functions (`supabase/functions/*`, server-side only)**: `SUPABASE_URL`, `SUPABASE_ANON_KEY` / `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY`, `APP_WEB_ORIGINS`, `INVITATION_PROXY_SECRET`. The proxy and the two hosted invitation functions require the same `INVITATION_PROXY_SECRET`. Set it only on Vercel Production and hosted Supabase during the approved rollout. Keep `INVITATION_TRUST_CF_CONNECTING_IP` unset in production. Reserve its `local-test` setting for the [loopback-only test session](docs/OPERATIONS.md#local-qr-integration-tests-and-demo-seed).

## Invariants

- Workspace and record-level authorization in server and database/RLS (API roles are `SELECT`-only through RLS; all writes go through `security definer` Postgres functions with `set search_path = ''` and `auth.uid()`). Helpers get own claims and explicitly assigned pantry/child records, never household finance totals or all child notes by default.
- Verified session identity; no client-authoritative role/actor/workspace. Actor type (`owner_email` or `helper_qr`) comes only from server-set `app_metadata`; only owner email accounts create households; helper internal addresses (`@internal.kasambahai.invalid`) are never shown or accepted at sign-in.
- Separate task definition/version/occurrence/submission/review. Standard tasks complete on valid submission; review-enabled tasks await owner decision.
- Expense approval differs from payment recording. Settlement is not new spending or actual transfer.
- Money uses integer centavos and immutable revisions/events; stock uses exact decimals (`numeric(12,3)`), explicit units and adjustment history.
- Child/medicine instructions are owner-provided, never medical advice or dose calculation; no child login.
- UTC timestamps plus named timezone; idempotent commands, row versions and database constraints.
- Never place secrets, photos, contacts, receipts or sensitive child/payroll data in logs, fixtures or memory. Use synthetic examples, not screenshot faces/names as client records.
- No chore-based attendance/deductions, ranking, tracking or biometrics. Future AI suggestions need confirmation and ordinary authorization.

## Work and verification

Inspect actual repository state; verify current integration docs and pin dependencies when scaffolding. Build vertical slices and test authorization below the UI, recurrence/review, expense totals/retries, stock adjustments and sensitive child access.

Never claim checks ran without evidence. Stay local; documentation authorization does not authorize purchases, external messages, deployment, hosted provisioning, Docker start, database resets, or production migration. Keep existing user changes.

Update `memory/PROJECT_STATE.md` and `memory/HANDOFF.md` after work, `MEMORY.md` after decisions, specifications and `docs/DECISIONS.md` together, `CHANGELOG.md` for delivered work, and `docs/CRUD_VERIFICATION.md` / `docs/project-brief.md` when applicable. Phase 1 is complete only after M1–M12 evidence.
