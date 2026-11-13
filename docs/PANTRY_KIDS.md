# Phase 1 Pantry, Shopping and Kids

These basic manual modules are part of the revised PHP 5,000 offer. Labels are observed in the reference; unseen detail behavior below is a bounded design default.

## Pantry

Owner creates an item with name, optional image/category, quantity, unit and low-stock threshold. Search and All/In Stock/Low Stock filters use current saved data. Item detail shows current quantity and adjustment history.

Stock state is derived: zero = Out of stock; above zero and <= threshold = Low stock; above threshold = In stock. Home Low Stock counts low plus out-of-stock active items, not shopping lines. Display unit alongside every quantity. Support exact decimals for kg/liter and whole quantities where configured; no automatic unit conversion. Example: 0.5 kg and 500 g are not merged without an explicit conversion feature.

Owner can grant a helper particular items or categories to view/update. Item creation needs explicit permission in a permitted category. Helpers cannot grant themselves access. Quantity changes record before/after, reason, actor, server time, expected version and command key. Reject negative final quantity and stale conflicting updates.

## Shopping list

Support add/edit/remove-or-archive, optional linked pantry item, requested quantity/unit, assigned helper, shortage label and purchased checkbox. Count open visible lines. A free-text line need not create a pantry record automatically.

Marking purchased opens confirmation: purchased quantity and unit, plus either **Restock this pantry item** or **Mark purchased only**. Restock is allowed only with update permission and compatible units; shopping completion and stock adjustment commit atomically. Duplicate taps/replay cannot increase inventory twice.

A low-stock item can be added to shopping with one action; do not create duplicates on every dashboard refresh. Purchase does not automatically create an expense. Receipt entry may explicitly link to the purchase while retaining one expense identity. No full procurement system, automatic buying, barcode scanner or expiry forecasting in Phase 1.

## Kids profiles and five tabs

Owner can add/select child, name, optional portrait, grade and school. No child login or mandatory birth date. Child picker identifies the active child clearly even though selection behavior is not shown in the reference.

| Tab | Basic included actions |
| --- | --- |
| Schedule | View date/timeline, add/edit timed activities, choose once or supported recurrence, assign helper, mark completed/reopen with audit |
| School | Enter school/grade, school-day timetable and school reminders/preparation notes; explicitly share required records |
| Meals | Enter meal time, owner-provided meal plan/preferences and preparation instructions; optionally create linked event |
| Medicine | Enter owner-provided note and reminder time; explicitly assign a reminder and necessary instructions |
| Notes | Add timestamped child notes, show author, edit through version history and select helper visibility |

School/meal/medicine records do not independently duplicate schedule events. Use explicit links and one occurrence identity if a record appears on both its tab and the timeline.

## Child events and helper behavior

Owner can assign an event to one helper. It appears in Kids' Tasks with minimum child identity and necessary instructions. Helper sees only assigned events plus explicitly shared records, not every tab/field for that child. General owner notes remain private unless shared. Helper may add an update on an assigned event; creating/editing global school or medicine instructions is owner-only.

Standard event completion records actor/time/note. A medicine reminder uses **Acknowledge reminder** and a clear recorded acknowledgment, not a verified-dose badge. Do not infer administration from opening the event, a checkbox, notification receipt or a chore photo. No dose suggestions, interactions, diagnosis, prescriptions or medical recommendations. All content comes from owner-provided instructions.

Use generic notification text for child/medicine reminders; sensitive details appear only after sign-in. Reassignment, schedule edit, sharing revocation and member removal must remove newly unauthorized access, including cached views.

## Acceptance examples

1. Owner sets rice 5 kg with low threshold 1 kg; authorized helper records use to 0.5 kg -> Low stock and Home count update.
2. Add rice to shopping; purchase 2 kg with confirmed restock -> 2.5 kg; retry remains 2.5 kg. A list-only completion leaves quantity unchanged.
3. Unauthorized helper cannot read or mutate another item's record or guess its image URL.
4. Create a child school event and a private medicine note. Assign the school event to helper A: A sees the event, not the medicine note.
5. Share a medicine reminder explicitly; acknowledgment is labeled as such. Remove sharing and verify new requests are denied.
6. Timeline, Home event count and helper list refer to the same event occurrence. Editing tomorrow's plan does not rewrite today's completed history.

These are product-data workflows, not healthcare or school-service integrations.
