# Phase 1 workflows

Revision 2 covers the full client reference. Domain rules apply regardless of final frontend.

## QR and membership

[QR_ONBOARDING.md](QR_ONBOARDING.md): owner shows expiring invitation; helper enters name/mobile, verifies, joins and opens own dashboard; owner list refreshes. Join creates helper role only. A new member initially has no child/pantry grants and sees an empty task list, plus own expense-submission action.

Deactivation denies new access, disables notifications and requires owner handling of unresolved assignments. Preserve authorship; never automatically reassign. Prevent removing final owner. Short-lived signed URLs may survive until expiry; use authenticated download if instant revocation is required.

## Chore generation and edits

Create definition + immutable schedule version; generate the next 14 days and extend hourly. Support once, daily, selected weekdays, monthly with month-end clamp and date preview. One occurrence per task/local date. Store UTC instants plus named timezone and local dates.

Each occurrence snapshots assignment, instructions/reference files, photo_required and review_required. Future definition edits default to next day; preserve completed, reviewed, blocked and past history. Transactionally update eligible future pending slots; removed slots become skipped with schedule-change reason. Archive stops generation and cancels future eligible work without deleting history.

Explicit current-occurrence actions require expected version and reason. Redo includes correction text and new due time. Skip is separate from completion. Reinstating an accidental skip requires audited owner action.

## Completion and review

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> blocked: report problem
    pending --> completed: valid submission and review off
    pending --> needs_review: valid submission and review on
    blocked --> completed: resolve and submit with review off
    blocked --> needs_review: resolve and submit with review on
    needs_review --> completed: owner approves exact submission
    needs_review --> redo_requested: owner requests correction
    completed --> redo_requested: owner requests correction
    redo_requested --> completed: resubmit with review off
    redo_requested --> needs_review: resubmit with review on
    redo_requested --> blocked: report problem
    blocked --> pending: owner resolves
    pending --> skipped: owner reason
    blocked --> skipped: owner reason
    needs_review --> skipped: owner reason
    redo_requested --> skipped: owner reason
```

Default review_required=false. Needs Review is visible as a filter and count, but not a completed state. Overdue is derived for unresolved states; waiting-for-owner review must be labeled clearly, not presented as helper nonperformance. Reviews target exact current submission/version, preserving old attempts. Completed history shows submission time and, where relevant, approval time separately.

## Upload/save integrity

Request a purpose/parent-bound private upload intent, upload, validate actual media and size, normalize/remove unnecessary metadata, then mark verified. Business command atomically links verified files, saves submission/expense/record, increments version and writes audit/outbox.

Required images must exist before successful submission. Failed upload does not change status. Reuse idempotency key after lost response; same key/different payload conflicts. Competing commands against old versions cannot both succeed. Cleanup checks that objects remain unlinked before deletion.

## Expenses

Manual draft -> pending -> approved -> paid(recorded), with correction/decline/void alternatives. Helper submits own claim; owner reviews exact revision and records actual external settlement. See [MONEY_MODULES.md](MONEY_MODULES.md) for precise accounting. Paying does not add spending again or update stock automatically.

## Pantry and shopping

Manual stock adjustment checks exact quantity/unit, permission and row version. Derived stock badge and authorized Home counts refresh after commit. Shopping completion optionally performs one explicit restock in the same transaction; separate expense entry needs confirmation. [PANTRY_KIDS.md](PANTRY_KIDS.md).

## Children

Owner records profiles/tab content and events. Shared links grant only specified content. Scheduler generates independent child-event occurrences. Authorized helper completes standard events or acknowledges a medicine reminder; no diagnosis or verified-dose inference. Schedule/list/Home reference the same occurrence ID.

## Dashboard updates and reminders

Query shared definitions in [ARCHITECTURE.md](ARCHITECTURE.md). Invalidate role-scoped caches after commit; authorized realtime events are hints, with focus/reconnect refetch and five-second polling while QR enrollment screen is active.

Proposed reminder defaults: helper overview 7 AM, due reminder plus one after 60 minutes if relevant, owner summary 7 PM; quiet hours 9 PM-7 AM. Awaiting owner review routes follow-up to owner, not repeated helper redo reminders. Include expense submission/decision, sharing-safe child reminders and low-stock transitions without duplicate spam.

Outbox dedupes by source occurrence/revision, recipient, kind and policy version; rechecks access/status/due time before sending. Five transient attempts with backoff/jitter as starting default; expired device destinations disabled. Coalesce outage catch-up. No private receipt/child/medicine detail in push. Device display/read is never guaranteed by provider acceptance.

## Phase 2 offline

Durable per-user/workspace local queue for eligible updates, files and stable command IDs. Sync on reopen/reconnect/manual retry; background sync is optional. Reauthorize replay; stale assignments/stock versions conflict rather than overwrite. Financial decisions and sensitive child edits remain online initially. Clear private caches at logout with warning for unsynced work.

## Command validation clarification — 15 November 2026

Mutable chore commands require a non-null expected row version. A repeated command key must match the persisted actor and business details; changed details are rejected with `idempotency_key_reused`, rather than reported as successfully saved. This applies to payment dates/method/references, stock quantities/reasons/notes, shopping quantities/restock choice, chore submission notes/photos/capture time and issue reason/photo. Current authorization remains required. Numeric entry accepts plain digits or correctly grouped thousands separators; ambiguous punctuation must not silently change an amount.

### Chore editor effective date — 17 November 2026

The current owner editor explicitly sends the household current date as `p_effective_from`, matching its “from today onward” text. The RPC default remains next day for callers that omit it. Eligible unsubmitted pending occurrences update; submitted, blocked, completed and past history retain their snapshots. Archive cancels eligible pending, unsubmitted occurrences from today onward; earlier work and redo/problem/submitted history remain actionable.
