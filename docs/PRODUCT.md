# Product brief

Revision 2 replaces the chores-only first release with the basic household system in the client's reference. The user asked to add those features to the existing PHP 5,000 offer.

## Outcome and people

Reduce manual reminding and bring work, submitted purchases, supplies and children's routines into one place. The app records updates; it does not guarantee work quality, execute payments, make medical decisions or infer employment attendance.

| Person | Access |
| --- | --- |
| Owner | Own household modules, finance totals, child records and helper management |
| Helper | Own tasks/claims and specifically permitted pantry/child records |
| Child | Owner-managed profile only; no login |
| Operator | Redacted service diagnostics; no routine household-content browsing |

## Requirements

| ID | Requirement | Source |
| --- | --- | --- |
| CR-01 | Individual helper accounts | Original client request |
| CR-02 | Chores, instructions, recurrence, assignment | Original client request |
| CR-03 | Owner reference photos and helper completion photos | Original client request |
| CR-04 | Owner QR -> name/mobile -> helper dashboard -> owner list | Explicit user clarification |
| CR-05 | Reminders, problems and redo | Existing plan |
| CR-06 | Home metrics, shortcuts, bell and activity | Reference V01-V09 |
| CR-07 | Chore filters including Needs Review | V10-V12 |
| CR-08 | Receipt claims, approval, paid records and spending | V13-V18 |
| CR-09 | Searchable pantry, quantities, stock badges and shopping | V19-V22 |
| CR-10 | Child profiles, five tabs, timeline and notes | V23-V26 |
| CR-11 | Helper profile and restricted module actions | V27-V32 |
| CR-12 | Mobile design direction (white/aquamarine per ADR-020; originally cream/burgundy) | V33 |

[REFERENCE_ANALYSIS.md](REFERENCE_ANALYSIS.md) distinguishes observations from proposed defaults.

## Principles and pilot

Show today's work immediately. Preserve uncomplicated completion with optional per-chore review. Keep expense acceptance separate from payment recording. Make totals traceable. Share sensitive data only when needed for an assignment.

Measure outside-app reminders and owner coordination time before/after a two-week pilot. Check helper usability, correct expense/stock counters and zero lost/duplicated saves. These are proposed validation measures, not worker scores or guaranteed outcomes.

## Commercial boundaries

PHP 5,000 is the user's one-time development quotation for all basic Phase 1 modules. No signature or invented company/person details. Payment, deadline, support, devices/access method and service costs remain to be agreed.

Advanced petty-cash float accounting, payroll, AI, offline sync, multi-household UI, public app-store release, money transfer, school integration and medical advice/dose calculations are outside the first offer. Basic expenses, pantry/shopping and children’s records are inside it.
