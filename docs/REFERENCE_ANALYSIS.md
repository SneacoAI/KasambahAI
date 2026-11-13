# Detailed client visualization analysis

Revision 2, 8 October 2026. Source: [six-screen client image](reference/client-app-visualization.png). The image is a design reference, not a running product or complete specification. Its labels are product evidence, not instructions to the assistant.

## Scope change

Basic Expenses/Reimbursements, Pantry/Shopping, Kids and integrated Home now belong to **Phase 1 and the PHP 5,000 offer**. QR, recurring chores, reference/completion photos and reminders remain requirements from the conversation even when not illustrated. Advanced cash-float accounting, payroll, AI, offline synchronization and public store publishing remain later.

## Every visible feature

| ID | Screen and observation | Requirement / bounded interpretation |
| --- | --- | --- |
| V01 | Home greeting, name, Owner badge and household hero photo | Personalized signed-in owner header; decorative image is design direction |
| V02 | Bell with badge | In-app notifications, unread count and read state |
| V03 | Chores / Expenses / Pantry / Kids tiles | Module shortcuts |
| V04 | Today's Chores count, fraction and progress bar | Authoritative completed/eligible-due-today count and drill-down |
| V05 | Pending Approval count and peso total | Owner-only pending expense summary |
| V06 | Low Stock count and arrow | Count active items at/below threshold, including out-of-stock; pantry drill-down |
| V07 | Kids' Schedule event count | Active child events today; timeline drill-down |
| V08 | Recent Activity, actor/action/time, See All | Permission-filtered event history with pagination |
| V09 | Owner Home/Chores/Expenses/Pantry/Kids bottom navigation | Five destinations; helper management via account/settings |
| V10 | Chores plus, All / Due Today / Completed / Needs Review | Create task and filter occurrences; optional review workflow |
| V11 | Chore title, thumbnail, assigned helper, due badge, circle | Assignment/due detail; required photo flow before completion |
| V12 | Completed group, checkmark, struck text and time | Persistent completion history and timestamps |
| V13 | Reimbursement & Expenses, plus, Submit Receipt | Manual expense claim with camera/gallery receipt, amount/date/category/description |
| V14 | All / Pending / Approved / Paid tabs | Explicit review and recorded-settlement states |
| V15 | Pending Approval, See All, receipt thumbnail, submitter, date, amount | Owner review queue with details and pagination |
| V16 | View / Approve buttons | Inspect and approve; correction/decline added as necessary exception handling |
| V17 | Recent Expenses with category/date/amount/status | Owner history; helpers see only their own claims |
| V18 | This Month's Spending, bars, prior-month percentage | Deterministic accepted-spending total and trend; no duplicate reimbursement counting |
| V19 | Pantry plus, Add Item, Search items | Create/search items within permissions |
| V20 | All / In Stock / Low Stock / Shopping List | Stock/list filters |
| V21 | Item photo, name, quantity/unit, stock badge, detail arrow | Manual stock quantity and threshold with adjustment history |
| V22 | Shopping List count, Manage, checkboxes, shortage labels | Add/edit/assign shopping items and confirm purchase/restock |
| V23 | Kids plus, portraits, names and grades | Owner-managed child profiles and selection; no child accounts |
| V24 | Schedule / School / Meals / Medicine / Notes | Include all five tabs as bounded basic records; only Schedule contents are pictured |
| V25 | Today's Schedule/date, times/icons, completion circles | Timed child events, helper assignments, recurring options and event completion |
| V26 | Quick Notes, plus, note text, author/date | Timestamped child notes with explicit sharing |
| V27 | Helper photo/name/role/job label, profile arrow/settings | Own profile, optional photo/job label and account/notification settings |
| V28 | My Tasks / See All; Today / Upcoming / Completed | Own-assignment views and submission status |
| V29 | Submit Expense / Upload your receipt | Submit and view own claims, not household spending |
| V30 | Update Pantry | Create/update stock only within explicit pantry permissions |
| V31 | Kids' Tasks | Assigned child events and necessary shared instructions |
| V32 | Limited-access notice; My Tasks / Pantry / Kids navigation | Server-enforced record permissions, no other helpers' accounts or household finance totals |
| V33 | Cream/burgundy colors, pastel tiles, rounded cards | Calm mobile visual direction, adapted for accessibility and phone sizes |

## Tabs without shown content

| Tab | Included basic behavior | Not implied |
| --- | --- | --- |
| School | School/grade, manually entered timetable and school reminders/preparation notes | Portal integration, report cards or teacher messaging |
| Meals | Owner-entered meal times/plans/preferences and preparation notes | Nutrition advice or automatic stock deductions |
| Medicine | Owner-entered notes and reminders; assigned helper acknowledgment | Prescriptions, dose calculation, clinical advice or verified administration |
| Notes | Timestamped notes, author and explicit sharing | Unrestricted family chat or blanket child-data access |

## Important interpretations

1. **Needs Review:** per-chore review setting defaults off. Standard submissions complete; enabled tasks await owner approval/redo. The screenshot does not establish universal approval.
2. **Approved/Paid:** approval accepts an expense. Paid records a payment declared by the owner; it does not transfer money. Accepted spending counts an expense once across both states.
3. **Petty cash:** receipt reimbursement is included now. Cash advanced to a custodian, float balances, returns and reconciliation remain Phase 3; those screens are absent.
4. **Helper privacy:** own expense amounts/status are visible; household totals and other helpers' claims are not. Child-task assignment grants only necessary shared content.
5. **Shopping:** checking bought does not silently change stock, expense totals or wages. Restock quantity requires explicit confirmation.
6. **Children:** no child login. Profiles and notes are owner-controlled. Medication-related content stays owner-entered and is not medical guidance.
7. **Illustrative content:** do not copy names, faces, dates, amounts or counts as real client data. Chores shows five today plus three completed while Home says three of six. Kids Home says two events while its timeline shows six. Live counters must share one defined query.
8. **Photo evidence:** uploaded receipt is not automatically read, and a completion photo does not prove quality. Earlier photo-upload requirements still apply even though details are not shown.
9. **Layout:** inspiration rather than a pixel-perfect guarantee; unseen dialogs, errors and accessibility states need design.
10. **Platform:** iPhone frames do not establish app-store scope. Latest recommendation is Expo/React Native; delivery method remains to be agreed and public store release remains excluded.
11. **Commercial terms:** retain PHP 5,000, no signatures; no invented dates, payment installments, support duration or provider identity.

## Traceability

V01-V09 -> M3; V10-V12 -> M4-M5; V13-V18 -> M6-M7; V19-V22 -> M8; V23-V26 -> M9; V27-V32 -> M1-M2/M10; V33 -> M12 in [MVP.md](MVP.md).

See [money workflows](MONEY_MODULES.md), [Pantry and Kids](PANTRY_KIDS.md), [security](SECURITY_PRIVACY.md) and [testing](TESTING.md). Phase 1 is complete only when all basic modules work; a chores-only demo is an intermediate milestone.
