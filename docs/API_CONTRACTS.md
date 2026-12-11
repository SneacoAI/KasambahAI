# Proposed API contracts

Revision 2. Logical routes below are design contracts, not implemented endpoints. Prefix /api/v1; adapt transport to selected hosting. Derive actor from verified session and workspace/role/grants from server records. Validate request fields and enforce invariants in database/RLS.

## Identity and Home

| Route | Actor | Behavior |
| --- | --- | --- |
| POST /workspaces | Verified user | Atomic initial household/owner |
| GET /workspaces/:w/members | Owner; helper self only | Permitted profile/contact fields |
| POST /workspaces/:w/invitations | Owner | Expiring single-use QR, no pre-entered helper contact |
| POST /workspaces/:w/invitations/:i/revoke | Owner | Revoke unused token |
| POST /invitations/preview | Token holder, rate-limited | Minimal join context; no consumption/private records. Implemented as Edge Function `preview-invitation` (ADR-028) |
| POST /invitations/accept | Token holder, rate-limited (no account) | Name, optional role/contact number, token; derive workspace/helper role; atomic membership + token + audit/notify; returns a restricted helper session. Implemented as Edge Function `redeem-invitation` for join and Reconnect QR (ADR-028) |
| POST /workspaces/:w/members/:m/deactivate | Owner | Revoke access, retain history, return unresolved assignments |
| GET /workspaces/:w/home | Owner | Defined overview cards; no helper fallback to owner projection |
| GET /workspaces/:w/activity | Authorized member | Filter before pagination/count; helpers only own/explicitly permitted events |
| PATCH /profile | Self | Allowed display fields and optional contact number only, never role or actor type |
| POST /workspaces/:w/grants | Owner | Explicit valid record/category permission |
| DELETE /workspaces/:w/grants/:g | Owner | Revoke and invalidate related views |

Returning successful QR redeemer gets the same membership. Already-active members consume no new invite. Inactive memberships require explicit owner restoration, not QR self-reactivation.

## Chores and review

| Route | Actor | Behavior |
| --- | --- | --- |
| POST /workspaces/:w/tasks | Owner | Definition, schedule, photoRequired, reviewRequired (default false), initial occurrences |
| PATCH /workspaces/:w/tasks/:t | Owner | Versioned future edits and preview |
| POST /workspaces/:w/tasks/:t/archive | Owner | Stop future generation, preserve history |
| GET /workspaces/:w/occurrences | Owner/assigned helper | Date/status/assignee filters and cursor |
| GET /workspaces/:w/occurrences/:o | Authorized record reader | Scoped instructions/history/images |
| POST /workspaces/:w/occurrences/:o/submissions | Current helper | Verified attachment IDs + expectedVersion; complete or needs_review according to snapshot |
| POST /workspaces/:w/occurrences/:o/reviews | Owner | Current submission/version + approve/redo and required correction reason |
| POST /workspaces/:w/occurrences/:o/issues | Current helper | Blocker with note/optional image |
| POST /workspaces/:w/occurrences/:o/actions | Owner | Resolve, redo, skip/restore or reassign with reason/version |
| GET /workspaces/:w/submissions/mine | Active helper | Own attempts; no new assignee's unrelated history |

## Expenses

| Route | Actor | Behavior |
| --- | --- | --- |
| POST /workspaces/:w/expenses | Helper self; owner | Draft purchase/claim; amountCentavos string, purchaseDate, category, description, receipt IDs or itemization |
| PATCH /workspaces/:w/expenses/:e/draft | Author/owner under state rules | Version-check editable draft, not posted history |
| POST /workspaces/:w/expenses/:e/submit | Author | Immutable pending revision |
| GET /workspaces/:w/expenses | Owner or self-submitter | Filter All/Pending/Approved/Paid; helpers constrained to own |
| GET /workspaces/:w/expenses/:e | Owner or self-submitter | Receipt/review detail |
| POST /workspaces/:w/expenses/:e/reviews | Owner | approve/needs_correction/decline, exact revision/version and reason where required |
| POST /workspaces/:w/expenses/:e/settlements | Owner | Record one full real-world payment, not execute transfer |
| POST /workspaces/:w/expenses/:e/void | Owner | Audited cancellation/reversal and linked replacement process |
| GET /workspaces/:w/spending | Owner only | Deterministic period total/buckets/comparison with explicit date basis |

## Pantry and Kids

| Route | Actor | Behavior |
| --- | --- | --- |
| GET /workspaces/:w/pantry | Owner/scoped helper | Search and stock filters only over permitted rows |
| POST /workspaces/:w/pantry | Owner or create grant | Item/unit/quantity/threshold; initialize adjustment |
| PATCH /workspaces/:w/pantry/:p | Owner or field-limited grant | Metadata/threshold changes; quantity uses adjustment command |
| POST /workspaces/:w/pantry/:p/adjustments | Owner/update grant | Exact delta/reason/expectedVersion; reject negative stock |
| GET/POST /workspaces/:w/shopping | Owner/scoped helper | List/create permitted lines |
| PATCH /workspaces/:w/shopping/:s | Owner/authorized assignee | Update planned item, not historical restock |
| POST /workspaces/:w/shopping/:s/purchase | Owner/authorized assignee | Explicit qty/unit and restock flag; stock permission required; atomic/one-time |
| GET/POST /workspaces/:w/children | Owner for create; helper minimal assigned read | Child profile/photo/grade; no child user accounts |
| PATCH /workspaces/:w/children/:c | Owner | Versioned profile edits |
| GET/POST /workspaces/:w/children/:c/records | Owner writes; helper reads explicit grants | School/meal/medicine/note; private default |
| PATCH /workspaces/:w/child-records/:r | Owner | Versioned text; retain prior sensitive instructions |
| GET/POST /workspaces/:w/children/:c/events | Owner writes; helper assigned reads | Timed/recurring events and source-record links |
| POST /workspaces/:w/child-occurrences/:o/actions | Owner/current assignee | complete/acknowledge/task-note; reopen owner-only; expectedVersion |
| GET /workspaces/:w/my-child-tasks | Helper | Own task list and minimum necessary shared details |

## Media/notifications and consistency

Purpose-bound upload/finalize/download endpoints authorize parent and actual file contents. Accept chore reference/completion, receipt, item/profile/child image purposes with explicit link checks. Unattached drafts use scoped draft tokens.

Recipient-only notification/read/device registration endpoints; safe push payloads. Owner cannot read every member's inbox merely because they own household records.

All retryable commands accept Idempotency-Key. Same key/body returns stored result; different body conflicts. Responses include request ID/current version. Use 400 input, 401 session, 403 action denied, 404 inaccessible record, 409 stale/transition/replay conflict, 413/415 media, 422 unmet prerequisite, 429 retry-after, 503 retryable failure. No secret paths or other household IDs in errors.

No arbitrary SQL/tool execution route. Future cash/payroll/AI contracts require their own reviewed permissions and tests.
