# Six-phase delivery roadmap

Revision 2. Basic expenses, pantry/shopping and Kids now start in Phase 1. No implementation or calendar commitment exists.

```mermaid
flowchart LR
    P1[1. Full client household version] --> P2[2. Reliability and routines]
    P2 --> P3[3. Advanced petty cash]
    P3 --> P4[4. Verified payroll]
    P4 --> P5[5. AI input assistance]
    P5 --> P6[6. AI review and reporting]
```

## Phase 1: complete reference

Build milestones 1A-1E in [MVP.md](MVP.md): QR/chores; expense approval/spending; pantry/shopping; child records and Home; full verification. Include all five Kids tabs as basic manually entered records. Add optional chore review.

Architecture: mobile client, authenticated commands, managed identity/database/private files, scheduling/outbox, record grants and deterministic dashboard queries.

Exit: M1-M12, actual-device pilot, restore proof, no critical access or data-loss defects. A chores-only demo is intermediate.

## Phase 2: reliability/routines

Durable offline queue for eligible task/stock updates, explicit sync/conflict states, language toggle, templates, confirmed day-off/leave and factual weekly summaries. Financial approval/payment and sensitive child changes stay online initially. Stock and Kids already exist.

Exit: restart/replay/removed-assignment/local-cache tests; day-off flow; observable usability improvement.

## Phase 3: advanced petty cash

Extend included expense records with custodian cash top-ups, running balances, returns, ledger corrections, low-balance alerts and reconciliation. Link original expense IDs so funding/payment movements cannot duplicate spending.

Exit: exact concurrent/retried balances and a reconciled pilot period. No salary offset.

## Phase 4: verified payroll

Confirmed attendance independent of chores; effective pay agreements; bale/repayment records; independently checked rules; payroll drafts/finalization/payslips and payout acknowledgment/dispute.

Exit: reviewed current rules and boundary fixtures; two independently checked parallel periods. No bank/agency remittance integration.

## Phase 5: AI input assistance

Taglish task drafts, voice transcripts, translations with originals, editable receipt extraction, optional starter plans. Confirm all writes through existing commands. Existing charts/reminders need no AI.

Exit: held-out evaluations, privacy/permissions, schema validation, quotas and manual fallback.

## Phase 6: AI review/reporting

Photo triage, scoped household questions and narratives grounded in deterministic queries. No worker ranking/discipline, payroll arithmetic or medication advice. Child/medicine content excluded from general AI retrieval by default.

Supply forecasts only when units and consumption history are reliable and evaluations beat a simple baseline.

Exit: useful shadow-mode results, adversarial access/prompt tests, source-backed answers and fail-safe behavior.

## Scope investment

Build record grants, expense revisions, stock adjustments and child schedules now because the reference needs them. Do not pre-build future cash/payroll/AI schemas. Re-estimate the expanded Phase 1 after a working 1A slice; no old chores-only estimate remains valid.
