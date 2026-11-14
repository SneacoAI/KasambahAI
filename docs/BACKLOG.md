# Implementation backlog

Status on 14 November 2026: P1-02 through P1-13 are built and tested on the local stack only; P1-01 (real-device and delivery spike) and P1-14 (device QA, pilot, handover) are not done. Details and gaps: `memory/PROJECT_STATE.md`. Revision 2 includes all reference modules in Phase 1. Relative sizes are not delivery dates.

| ID | Package | Dependencies | Size | Completion evidence |
| --- | --- | --- | --- | --- |
| P1-01 | Platform/auth/QR/camera/push device spike | None | M | Chosen access method and real-device flow proven |
| P1-02 | TypeScript app/API scaffold and synthetic environment | Platform choice | M | Pinned dependencies, real lint/type/build/CI commands |
| P1-03 | Workspaces, verified joining, record grants/private media | P1-01/02 | L | Two-household/removed-member/record-policy tests |
| P1-04 | Recurrence and chore definitions | P1-03 | L | Schedule boundaries, version edits and dedupe |
| P1-05 | Photo completion, optional review and exceptions | P1-04 | L | Full assignment -> submission -> review/redo loop |
| P1-06 | Helper account/task UX and own history | P1-05 | M | Narrow-phone usability and role-safe navigation |
| P1-07 | Expense draft/submit/review/settlement | P1-03 | L | Revision conflicts, own-claim privacy, one-time payment record |
| P1-08 | Spending/history queries and chart | P1-07 | M | Month/zero baseline fixtures, no repayment double count |
| P1-09 | Pantry items, grants, adjustments and stock filters | P1-03 | L | Exact units, nonnegative/concurrent changes and access |
| P1-10 | Shopping/confirmed restock | P1-09 | M | Atomic purchase/restock, no duplicate increase |
| P1-11 | Child profiles/five tabs/record sharing | P1-03 | L | School/Meals/Medicine/Notes basics and private-by-default grants |
| P1-12 | Child events/recurrence/assigned actions | P1-04/11 | L | Minimum-data assignments, no verified-dose inference |
| P1-13 | Owner Home, activity, notifications/reminders | P1-05/08/10/12 | L | All counters/drill-downs align; generic private notifications |
| P1-14 | Full QA/restore/device/pilot/handover | P1-06 through 13 | L | M1-M12 and two-week pilot evidence |

Milestone 1A = P1-01 through 06. 1B = 07-08. 1C = 09-10. 1D = 11-13. 1E = 14. Tasks may be developed in dependency order; this does not authorize additional agents or public deployment.

## Later phases

| Phase | Packages | Gate |
| --- | --- | --- |
| 2 | Durable sync/conflicts, language toggle, templates, confirmed leave | Restart/replay/grant revocation and routine scenarios |
| 3 | Cash accounts, linked ledger entries, returns/reversals/reconciliation | Exact balances; no duplicate expense/funding recognition |
| 4 | Official rule research/review, employment/attendance, advances, calculator, payslips | Verified rules and two parallel periods |
| 5 | Provider/privacy/evaluation, durable queue, task/voice/translation/receipt drafts | Held-out evaluation, permissions and fallbacks |
| 6 | Shadow triage, scoped read tools, grounded reporting, optional forecasts | Access/adversarial tests and measured usefulness |

## Definition of done

Complete behavior and meaningful error states; database authorization/invariants; relevant tests/build/static checks; migration/config/rollback evidence; no private fixtures/secrets; specifications/state/handoff updated. A chores-only delivery does not finish the revised offer.

Start with P1-01/02 and the smallest 1A slice, while planning resources for the entire enlarged scope. Re-estimate effort before committing a date; user has supplied a fee, not a delivery schedule.
