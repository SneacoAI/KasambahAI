# KasambahAI — handoff for ChatGPT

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
| Accounts, phone sign-in, QR onboarding for helpers | Built, tested, walked through in a browser |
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
- Phone sign-in works only for 13 synthetic numbers listed under `[auth.sms.test_otp]` in `supabase/config.toml`. Demo logins: owner `0900 000 0001` code `111111`; helpers `0900 000 0002` code `222222` and `0900 000 0003` code `333333`. This is a local test facility, not SMS delivery.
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
