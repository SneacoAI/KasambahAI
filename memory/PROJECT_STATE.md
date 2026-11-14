# Current project state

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
