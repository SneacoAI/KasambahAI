# Data model

Revision 2 conceptual schema; no migrations exist. UUID identifiers, workspace-scoped foreign keys, server timestamps and role/record checks apply throughout. Implement Phase 1 entities now; later tables only when their phase begins.

## Relationships

```mermaid
erDiagram
    WORKSPACES ||--o{ MEMBERSHIPS : contains
    WORKSPACES ||--o{ TASKS : owns
    TASKS ||--o{ OCCURRENCES : schedules
    OCCURRENCES ||--o{ SUBMISSIONS : records
    SUBMISSIONS ||--o{ TASK_REVIEWS : receives
    MEMBERSHIPS ||--o{ EXPENSES : submits
    EXPENSES ||--|{ EXPENSE_REVISIONS : preserves
    EXPENSES ||--o{ SETTLEMENTS : records
    WORKSPACES ||--o{ PANTRY_ITEMS : stocks
    PANTRY_ITEMS ||--o{ INVENTORY_ADJUSTMENTS : records
    PANTRY_ITEMS ||--o{ SHOPPING_ITEMS : requested_by
    WORKSPACES ||--o{ CHILDREN : contains
    CHILDREN ||--o{ CHILD_RECORDS : describes
    CHILDREN ||--o{ CHILD_EVENTS : schedules
    CHILD_EVENTS ||--o{ CHILD_EVENT_OCCURRENCES : generates
    MEMBERSHIPS ||--o{ RECORD_GRANTS : receives
```

## Identity and shared services

| Entity | Key fields / invariants |
| --- | --- |
| profiles | Auth user ID, display name, optional avatar/job label, locale; editable fields never authorize roles |
| workspaces | Name, timezone (Asia/Manila default), owner membership |
| memberships | workspace/user unique, owner/helper, active/inactive; cannot remove final owner |
| invitations | Issuer, token hash, expiry/revocation/redemption, redeemer/result membership; no pre-entered contact; atomic one-use QR |
| record_grants | Member, module, resource/category, permission (view/update/create), issuer/expiry; validated target; separate typed grant tables preferred |
| attachments | Uploader, purpose, parent/draft binding, private object key, media/size, verification state, expiry; one valid same-workspace target |
| attachment links | Explicit links for task references, submissions, expenses, pantry images, child/profile images and notes; validate grants through parent |
| audit_events | Actor, action, object/version, time, minimal safe metadata; append-only |
| notifications | Recipient, safe summary, source reference, dedupe key, read time |
| push_destinations | Member/device, adapter type, protected token/subscription, revocation; scoped delivery |
| notification_outbox | Notification/destination unique, attempts/state/lease/retry time |
| idempotency_records | Workspace/actor/operation/key unique, request hash, stored result; domain uniqueness survives request-record expiry |

Phone contact comes from verified Auth identity, visible only to the owner and self. Bootstrapping workspace/owner is atomic with deferred FK or a reviewed internal procedure.

## Chores and review

| Entity | Key fields |
| --- | --- |
| tasks | Title/instructions, archive marker; stable definition identity |
| schedule_versions | Assignee, recurrence/local due time/timezone, effective range, photo_required, review_required (false default) |
| occurrences | Task/version/local date unique, due time, current assignee, status, row_version, current_submission_id; snapshot instructions/references/review rules |
| submissions | Occurrence, author, server time, untrusted optional capture time, note, idempotency key; immutable |
| task_reviews | Exact submission ID, owner decision/comment/time; approve or redo; decision requires current version |
| issues | Occurrence, author/reason, optional image, resolution history |

Statuses: pending, blocked, needs_review, completed, redo_requested, skipped. Overdue is derived for unresolved states. Reviews preserve all prior submission attempts. Enforce current submission belonging to same occurrence. Membership removal never rewrites history.

Recurrence uses once/daily/weekly ISO weekdays/monthly; missing monthly date clamps to last day. Store UTC instants plus local date/time and named timezone. Unique task/local date prevents scheduler retries or version edits creating duplicates. Child events use the same tested schedule library but independent occurrence IDs.

## Expenses and reimbursements: Phase 1

| Entity | Key fields / rules |
| --- | --- |
| expenses | Submitter/claimant, type (reimbursement/direct_household), current_revision_id, state, row_version, related correction ID |
| expense_revisions | Positive amount_centavos bigint, currency PHP, purchase_date, category, merchant/description, receipt IDs or no-receipt reason/itemization, revision number; immutable after submission |
| expense_reviews | Revision-specific owner approve/needs_correction/decline/void decision, reason/time; preserve previous revisions |
| settlements | Accepted expense ID, amount, paid_at, method/reference/note, recorder; one active full settlement per expense in Phase 1; reversals append |
| expense_items | Optional manually entered itemization; no automatic OCR |

State: draft -> pending -> approved -> paid, with needs_correction, declined and voided branches. API monetary values use integer decimal strings. Paid is recorded settlement, not transfer. Reports count accepted expense amount once; settlement is not a second expense. See [MONEY_MODULES.md](MONEY_MODULES.md).

## Pantry/shopping: Phase 1

| Entity | Key fields / rules |
| --- | --- |
| pantry_items | Name/category/image, unit, quantity numeric(12,3), low_threshold numeric(12,3), archive marker, row_version |
| inventory_adjustments | Item, signed exact delta, before/after, reason, actor/time, optional shopping source, idempotency key |
| shopping_items | Linked pantry item or free-text name, requested qty/unit, assignee/visibility, status, purchased_at, row_version |
| pantry permissions | Member and permitted item/category; explicit create capability for new items in a permitted category |

Reject negative resulting stock. Exact unit conversion is not implicit. At zero show out-of-stock; above zero at/below threshold low-stock; otherwise in-stock. Link a shopping purchase to at most one restock action in Phase 1 to prevent duplicate increases.

## Children: Phase 1

| Entity | Key fields / rules |
| --- | --- |
| children | Name, optional photo/grade/school; no Auth user or compulsory birth date |
| child_records | Child, kind school/meal/medicine/note, owner-entered structured text, version, author/time, archive marker |
| child_record_grants | Specific record/member/read permission; no child-wide medical access inferred |
| child_events | Child, title/kind, date/time or recurrence, assignee, owner instructions, permitted source record links, version |
| child_event_occurrences | Event/date/time slot unique, local date, due time, current assignee, state/version, current acknowledgment |
| child_event_actions | Complete/reopen or medicine-reminder acknowledgment, actor/time, note, idempotency key; immutable |

A child task grants minimum child name and task instructions, not all child records. Shared note author attribution does not expose contact directories. Helpers may add a task-related note for an assigned event; only owner publishes/edits sensitive general records. Medicine acknowledgments are labeled accordingly, never converted to verified administration.

## Integrity/performance

Composite workspace/ID keys prevent cross-household joins. Index membership lookup, occurrence assignee/time/state, expense state/purchase date, stock item/category, child-event assignee/date, grants and attachment FKs. Use RLS plus column/transition constraints, invoker-safe views and reviewed privileged functions. Lock/compare row versions for review, settlement and stock changes; use idempotent transactions.

Paginate using stable time+ID cursors. Do not cache owner aggregates in helper-accessible rows. Test query plans against synthetic scale data.

## Later additions

Phase 2 sync/leave/templates. Phase 3 cash_accounts/cash_entries/reconciliations linked to existing expenses. Phase 4 employment/attendance/payroll rules/runs/advances/payslips. Phase 5 AI jobs/results/preferences/usage. Phase 6 optional reports/triage evaluations. Inventory and child data already exist in Phase 1, not a future-only schema.
