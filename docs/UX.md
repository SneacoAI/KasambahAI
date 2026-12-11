# UX specification from client reference

Revision 2 follows [REFERENCE_ANALYSIS.md](REFERENCE_ANALYSIS.md). White background and light aquamarine primary actions (ADR-020, replacing the reference's cream and burgundy), soft colored module tiles, rounded cards, calm typography and recognizable icons. Use original/licensed imagery, not screenshot portraits as client assets. Adapt layout for readability, not exact pixels.

## Owner navigation and screens

Bottom tabs: **Home, Chores, Expenses, Pantry, Kids**. Profile/settings leads to helper management and household preferences.

| Screen | Controls/content |
| --- | --- |
| Home | Greeting/name/Owner role, optional decorative header, notification bell/badge; four module tiles; chore progress, pending expense count/value, low stock, today's child events; recent activity/See All |
| Chores | Add; All/Due Today/Completed/Needs Review; image/title/helper/due badge; completed timestamps; details/photo submissions/optional review |
| Expenses | Reimbursement & Expenses; Add/Submit Receipt; All/Pending/Approved/Paid; pending detail/View/Approve; recent categories; monthly total/bars/comparison |
| Pantry | Search/Add; All/In Stock/Low Stock/Shopping List; images/quantity/unit/status; shopping count/Manage/checkoff |
| Kids | Add child/profile selector; name/photo/grade; Schedule/School/Meals/Medicine/Notes; date/timeline/checkoff; quick notes/author/time |
| Helpers/settings | Show QR/expiry, owner list with verified contact, explicit module/record grants, deactivation |

Home counters and drill-downs use the same query definitions. Pending Approval on Home means expense review, not all chore reviews combined.

## Helper screens

Home is **Helper Account / My Tasks** with optional photo, name, Helper role, job label/settings. Today/Upcoming/Completed and See All show only assigned work. Surface needs_review status without pretending it is completed.

Quick actions: Submit Expense, Update Pantry, Kids' Tasks. Bottom tabs: My Tasks, Pantry, Kids. Own expense history is reachable from Submit Expense/account without exposing the owner's finance navigation or totals.

New helper flow: scan owner QR -> name/mobile -> phone verification -> join -> task dashboard; owner list auto-refreshes. Unassigned pantry/Kids show a clear empty state, not household-wide access. Show the limited-access message in everyday language.

## Interaction details

Photo-required completion opens capture/gallery/preview then Submit. Review-enabled tasks display Waiting for owner review; other submissions complete immediately. Owner review shows exact photo version and approve/redo reason.

Receipt form is manual; show a clear amount/date/category confirmation. Paid says payment recorded, not payment sent. Helpers see own pending/correction/approved/paid status.

Shopping checkbox opens purchase/restock confirmation. Display units every time. A successful list-only action explicitly says stock unchanged.

Child selection must be visible. Use a horizontal-scroll tab strip if five tabs do not fit. Schedule has dates/times and event status. Medicine reminder control says Acknowledge reminder; avoid wording that certifies actual administration.

## Required states and accessibility

Empty lists, no assignments, validation errors, expired email link or code, expired QR, access ended on this phone, upload progress/failure, stale edit, removed permission, denied notification permission and reconnect refresh all need visible states. Phase 1 requires online saving; Phase 2 queued state must say saved on device, not synced.

Use readable type, at least approximately 44 CSS-pixel touch targets, icon labels, strong contrast, focus/keyboard support where relevant, screen-reader names and reduced motion. Status must not rely on color/strikethrough alone. Test large text/narrow phones and receipt readability. No public images or sensitive text in notification previews.

Show the initial app version's chosen access method plainly; no promise that store publication follows merely from native-looking mockups.
