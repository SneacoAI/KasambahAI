# Phase 1: expanded client MVP

Revision 2 covers the complete basic household reference. Internal milestones are parts of one PHP 5,000 scope.

| ID | Feature | Acceptance |
| --- | --- | --- |
| M1 | QR helper joining | Two helpers scan fresh owner QR, enter name/mobile, verify and join; owner list updates without owner entering their details |
| M2 | Helper account/dashboard | Own photo/name/job label/settings; Today/Upcoming/Completed; permitted expense/pantry/kids actions |
| M3 | Owner Home | Four shortcuts, bell/badge, chore progress, pending expense count/value, low stock, today's child events and activity |
| M4 | Chores | Once/daily/selected weekdays/monthly, due time, assignment, reference images, filters and future edits |
| M5 | Photo completion and optional review | Photo history/time; Needs Review when enabled; approve/redo, blockers, skip/reassign |
| M6 | Expenses/reimbursements | Manual amount/date/category/description, receipt or explained itemization, owner review/approve/correction/decline, Pending/Approved/Paid |
| M7 | Spending | Owner-only monthly accepted total, weekly bars, comparable prior-period percentage and history without double counting repayments |
| M8 | Pantry/shopping | Search, item photo/quantity/unit/threshold, stock filters, adjustment history, category-scoped helper creation, separately granted quantity updates, shopping management/purchase/restock |
| M9 | Kids | Profiles/photo/grade; Schedule, School, Meals, Medicine, Notes; timed/recurring events, completion and quick notes |
| M10 | Permissions | Helpers see own claims and explicitly permitted pantry/child records; no household totals, other helper accounts or unshared sensitive information |
| M11 | Reliability/reminders | Relevant reminders/daily summary, transactional retries, verified uploads, reconnect refresh and consistent counters |
| M12 | Design/handover | Reference-inspired mobile UI (white/aquamarine palette per ADR-020, replacing cream/burgundy), agreed-device checks, setup and walkthrough |

## Internal milestones

1A identity/QR, media, chores, helper dashboard.
1B expense approval and spending.
1C pantry/shopping.
1D child records/timeline and integrated Home.
1E access/failure/restore/device checks and pilot.

**1A alone is not final delivery.** All M1-M12 are required.

## Defaults

One household, owner/helper roles, Asia/Manila timezone. Chore photos required by default with owner override. Review-required defaults off; when on, submitted work becomes Needs Review and is not counted completed until approved. Use camera/gallery, validated image formats and compression.

Online save in Phase 1; never show unsaved data as committed. Durable offline queue is later. Owner email sign-in and expiring helper QR follow [QR_ONBOARDING.md](QR_ONBOARDING.md) and ADR-028 (browser-only, no SMS).

Expenses are manually entered and approved; Paid records real-world settlement, not a transfer. Pantry uses explicit quantity/unit and manual thresholds; no implicit unit conversion or meal deduction. Medicine is owner-entered notes/reminders only; helper acknowledgment does not certify a dose.

Latest frontend recommendation is Expo/React Native/TypeScript, pending device/delivery agreement. No production resources exist.

## Release gate

Run [TESTING.md](TESTING.md) with separate roles and households on agreed phones. Demonstrate every module, review/redo, expense settlement and totals, shopping/restock, restricted child tasks/notes, failed upload/retry, notifications and removed-member denial. Verify database/media restore. Pilot for two weeks and fix critical privacy/data-loss defects.

## Exclusions

Advanced cash float/top-ups/balances/reconciliation, payroll/bale, AI, full offline sync, school/bank integrations, clinical functionality, multi-household UI and public app-store release. Payment/timing/support remain unconfirmed. Unseen subsystems are not implied by a tab label.
