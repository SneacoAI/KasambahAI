# Repository instructions

Read MEMORY.md, memory/PROJECT_STATE.md, memory/HANDOFF.md, [reference analysis](docs/REFERENCE_ANALYSIS.md), [MVP](docs/MVP.md), and the active domain specification. Latest user directions override these files.

## Scope

Revision 2 Phase 1 includes QR joining, owner Home, Chores, Expenses/Reimbursements, Pantry/Shopping, all five Kids tabs and restricted helper dashboard. All basic modules belong to the user's PHP 5,000 offer. Chores-only scope is superseded.

Advanced cash float, payroll, AI, durable offline sync and public store release remain later. Do not infer bank transfers, school integration or clinical features from tab labels. Latest frontend recommendation is Expo/React Native/TypeScript, pending selection; do not blindly scaffold the old PWA-only baseline.

## Invariants

- Workspace and record-level authorization in server and database/RLS. Helpers get own claims and explicitly assigned pantry/child records, never household finance totals or all child notes by default.
- Verified session identity; no client-authoritative role/actor/workspace.
- Separate task definition/version/occurrence/submission/review. Standard tasks complete on valid submission; review-enabled tasks await owner decision.
- Expense approval differs from payment recording. Settlement is not new spending or actual transfer.
- Money uses integer centavos and immutable revisions/events; stock uses exact decimals, explicit units and adjustment history.
- Child/medicine instructions are owner-provided, never medical advice or dose calculation; no child login.
- UTC timestamps plus named timezone; idempotent commands, row versions and database constraints.
- Never place secrets, photos, contacts, receipts or sensitive child/payroll data in logs, fixtures or memory. Use synthetic examples, not screenshot faces/names as client records.
- No chore-based attendance/deductions, ranking, tracking or biometrics. Future AI suggestions need confirmation and ordinary authorization.

## Work and verification

Inspect actual repository state; verify current integration docs and pin dependencies when scaffolding. Build vertical slices and test authorization below the UI, recurrence/review, expense totals/retries, stock adjustments and sensitive child access.

Never claim checks ran without evidence. Documentation authorization does not authorize purchases, external messages, deployment or production migration. Keep existing user changes.

Update project state/handoff after work, durable memory after decisions, specifications/ADRs together, and CHANGELOG for delivered work. Phase 1 is complete only after M1-M12 evidence.
