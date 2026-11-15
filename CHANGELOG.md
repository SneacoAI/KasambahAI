# Changelog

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
