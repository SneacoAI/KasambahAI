# Testing and client acceptance

Revision 2. No application tests have run. Use unit tests for deterministic rules, database tests for permissions/transactions, and focused end-to-end tests for the complete household flow. Use at least two synthetic households, separate owners/helpers and private/unshared child records.

## Critical checks

| Area | Cases |
| --- | --- |
| QR/auth | Scan not consumed; expiry/revocation; single concurrent winner; Reconnect QR restores only its helper; turned-off helper session dropped; inactive user cannot self-restore; owner email link needs a tap, expiry/replay, email change in two steps |
| Permissions | Foreign UUID/media denied; helper cannot approve expenses/review own chore; no household aggregates/other claims; explicit pantry/child grants |
| Chores | Daily/weekly/once/monthly/leap/midnight; version edits/archive; duplicate generation; review off/on; wrong-version review/redo/skip |
| Media | Missing required photo, wrong/corrupt/large file, interrupted upload, lost response, orphan cleanup and expired access |
| Expenses | Positive exact centavos; submitted revisions immutable; correction/decline/void; duplicate/racing approval/payment; no paid double count |
| Spending | Pending 850+400=1250; approve850 -> pending400/spending850; pay850 -> spending850; local month edges, weekly sum, zero prior comparison |
| Pantry | Decimal quantity/unit, thresholds/zero, negative rejection, stale/concurrent adjustments, category-create grants |
| Shopping | List-only vs confirmed restock; retry stays once; unit mismatch and missing stock permission; no automatic expense |
| Kids | Child selection/five tabs, event recurrence, specific sharing, private medicine note inaccessible through assigned school task, acknowledgment wording |
| Home/activity | Shared card/drill-down definitions; unseen data excluded before pagination/count; stale caches refetch |
| Notifications | Quiet hours, stale/removed assignments, owner-review follow-up, repeated tick, private text not leaked, provider outage |
| Mobile/operations | Agreed phone/large text/camera/notifications; fresh schema/upgrade; rollback; database plus media restore; secrets absent |

## Full client acceptance script

1. Owner shows two fresh QR invitations. Helpers enter name/mobile, verify and reach their own dashboards; owner sees both without entering details.
2. Confirm helper profile/task tabs and empty unauthorized Pantry/Kids. Neither helper can see the other's contact or receipts.
3. Owner creates repeating chores with reference/photos. Demonstrate ordinary completion and separate review-enabled Needs Review -> approve/redo.
4. Fail an upload and retry; verify no false completed status or duplicate submission.
5. Helper submits a PHP 850 receipt and another a PHP 400 claim. Owner sees pending PHP 1,250; helpers see only their own.
6. Approve and record payment of PHP 850. Show accepted monthly spending remains PHP 850 and pending PHP 400. Test correction/decline and retained audit.
7. Add rice 5 kg/threshold1; grant helper stock updates, record 0.5 kg remaining. Verify Low Stock and Home count.
8. Add shopping request; confirm 2 kg restock -> 2.5 kg. Duplicate request remains 2.5 kg; list-only completion does not restock.
9. Create child/profile, School/Meals/Medicine/Notes records and timeline events. Assign a school event while leaving medicine note private; helper cannot access the note.
10. Explicitly share a medicine reminder; helper action is acknowledgment only. Revoke sharing and verify new access is denied.
11. Verify every Home card, activity, notification badge, filters and date selection against source records.
12. Remove a helper. New reads/writes/media access and notifications are denied; history remains.
13. Demonstrate agreed-phone reminders, failure recovery, setup/walkthrough and two-week pilot. Compare owner effort with baseline.

No real child/receipt details in test artifacts or repository logs.

## Later gates

Phase 2 offline restart/replay/storage-exhaustion/user-change tests. Phase 3 ledger/reconciliation races and source links. Phase 4 reviewed rule/date/rounding and independent payroll periods. Phases 5-6 held-out quality, schema failures, revoked/stale inputs, prompt injection, access leaks and manual fallback.

## Proposed quality targets

Useful first task text within three seconds on selected phone/network profile; owner QR list refresh within five seconds under normal connectivity; eligible notification dispatch within ten minutes under healthy services. These are unmeasured targets, not guarantees. Keep upload latency and delivery/read acknowledgment separate.
