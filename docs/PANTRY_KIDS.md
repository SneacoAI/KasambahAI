# Phase 1 Pantry, Shopping and Kids

These basic manual modules are part of the revised PHP 5,000 offer. Labels are observed in the reference; unseen detail behavior below is a bounded design default.

## Pantry

Owner creates an item with name, optional image/category, quantity, unit and low-stock threshold. Search and All/In Stock/Low Stock filters use current saved data. Item detail shows current quantity and adjustment history.

Stock state is derived: zero = Out of stock; above zero and <= threshold = Low stock; above threshold = In stock. Home Low Stock counts low plus out-of-stock active items, not shopping lines. Display unit alongside every quantity. Support exact decimals for kg/liter and whole quantities where configured; no automatic unit conversion. Example: 0.5 kg and 500 g are not merged without an explicit conversion feature.

Owners manage pantry item metadata, archives and grants. An item or category grant gives the selected helper view access. A category grant covers existing and future items in that category. Owners can independently allow the helper to add items to that category and set the initial stock. Later quantity changes and shopping restock require update access. Existing grants default to creation disabled, and item grants cannot enable creation.

Item creation records the caller's membership on the item, the initial stock adjustment and the audit event. A helper's retry requires an active membership, current create permission for the original category and visibility of the active item. It returns the original item ID and version. Active item names are unique per household, regardless of category or letter case. Helpers receive a generic conflict when a name is already taken.

Quantity changes record before/after, reason, actor, server time, expected version and command key. Reject negative final quantity and stale conflicting updates.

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

## Command validation clarification — 15 November 2026

Mutable chore commands require a non-null expected row version. A repeated command key must match the persisted actor and business details; changed details are rejected with `idempotency_key_reused`, rather than reported as successfully saved. This applies to payment dates/method/references, stock quantities/reasons/notes, shopping quantities/restock choice, chore submission notes/photos/capture time and issue reason/photo. Current authorization remains required. Numeric entry accepts plain digits or correctly grouped thousands separators; ambiguous punctuation must not silently change an amount.

### Form failure behavior — 17 November 2026

Child profile and note sheets retain entered fields on failed commands and display the error inside the sheet. Save/archive/remove commands share a synchronous in-flight guard. Failed schedule/note reads show retry feedback rather than a successful empty result. This does not establish idempotent lost-response retries for record creation.
