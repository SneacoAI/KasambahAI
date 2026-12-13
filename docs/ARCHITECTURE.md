# System architecture

Revision 2: all basic modules in the client's reference are Phase 1. No application code or cloud resources exist.

## Platform and components

Latest recommendation is React Native + Expo with TypeScript for future Android/iOS distribution. The user has not selected the framework. Public store publication is outside the initial offer; agree the pilot access/distribution method before implementation. The business contracts below support either a native client or web alternative.

| Component | Recommended role |
| --- | --- |
| Mobile client | Owner five-tab UI; helper task/pantry/kids UI; camera/gallery; session and notification settings |
| Authenticated TypeScript command API | Verify identity, active membership, role and record grants; validate actions and coordinate transactions |
| Supabase Auth | Owner identity by emailed 6-digit code (primary) with a secondary tap-to-confirm link; server-minted restricted helper sessions from QR redemption; no SMS (ADR-028) |
| PostgreSQL with RLS | Workspaces, recurrence, review, expenses, inventory, child records, audit and dashboard queries |
| Private Storage | Reference/completion photos, receipt images, explicitly shared profile/child/item images |
| Scheduler and outbox worker | Occurrence generation, approved reminders, event delivery, cleanup and bounded retries |
| Realtime or scoped refresh | Owner member list, task status, counts and activity; authorized foreground polling fallback |
| Provider adapters | Email (SMTP) for owner sign-in; Web Push later; file delivery |

Routine DB requests preserve the verified user's authorization context. Do not pass unrestricted service credentials from client requests. RLS plus database constraints/triggers enforce invariants even through direct Data API calls. Server-only jobs have narrowly scoped credentials and authenticated internal entry points.

## Component diagram

```mermaid
flowchart TB
    O[Owner app] --> API[Authenticated command API]
    H[Helper app] --> API
    O --> Auth[Managed Auth]
    H --> Auth
    API --> DB[(Postgres and RLS)]
    API --> Media[Private media]
    O -->|Scoped upload| Media
    H -->|Scoped upload| Media
    S[Scheduler] --> J[Bounded jobs and outbox sender]
    J --> DB
    J --> Push[Selected push adapter]
    Push --> O
    Push --> H
    DB --> Refresh[Permission-scoped refresh]
    Refresh --> O
    Refresh --> H
```

## Phase 1 domain modules

| Module | Owns | Boundaries |
| --- | --- | --- |
| Identity | Workspace, owner/helper membership, QR invitations, basic profile | QR creates helper role only; no private data before joining |
| Chores | Definitions, schedule versions, occurrences, submissions, optional review and problems | Does not write attendance, payroll or child clinical records |
| Expenses | Claim revisions, review decisions, settlement records and spending queries | No actual transfer, cash-float balance, receipt OCR or wage deduction |
| Pantry | Items, exact quantities/units, thresholds, adjustments, shopping | No automatic deductions from receipts or meal plans |
| Kids | Child profiles, five content tabs, schedules/occurrences, acknowledgments and explicit sharing | No child login, school integration, dose calculation or blanket helper access |
| Home/activity | Role-scoped query projections and linked activity | No separate editable source of counters; helper projection excludes finances |
| Media/notifications | Authorized file intents/links, recipients, attempts, read state | No private file URLs or sensitive medicine/finance details in push |

Cross-module links reference existing source IDs. Shopping completion/restock can be atomic but expense creation needs explicit confirmation. A child event displayed in a helper task list retains child-event identity; it is not duplicated as an independent chore.

## Dashboard query definitions

Use workspace-local dates and current authorized records:
- Chores: completed occurrences due today / all due-today occurrences except skipped or schedule-canceled. Needs Review is unresolved, not completed.
- Pending Approval: number and sum of current pending expense revisions; exclude drafts/correction/declined/voided.
- Low Stock: active pantry items with quantity <= threshold, including zero; count items, not shortage units or shopping lines.
- Kids' Schedule: active non-canceled event occurrences dated today, including completed/acknowledged ones.
- Activity: append-only events projected to the viewer; filter before counting or pagination.
- Spending: accepted expenses dated in the local month, counted once whether approved or paid. [MONEY_MODULES.md](MONEY_MODULES.md) defines comparison and chart buckets.

Use one query contract for card, drill-down and badge so the mockup's inconsistent sample counts are not copied into behavior.

## Transactions and jobs

Commit state + audit + outbox atomically. Send external notifications after commit. Upload and DB transaction cannot be atomic: verify upload intent, finalize attachment, then link during the business command; clean up confirmed orphans after a grace period.

Task/child occurrence generation: hourly plus schedule changes, 14-day horizon, persisted catch-up and unique occurrence keys. Reminder sender: every five minutes with relevance/quiet-hour checks, leases, dedupe and bounded retries. Coalesce historical notifications after outages. Never claim provider acceptance proves a person read the reminder.

## Evolution

Phase 2 adds device queues (SQLite/files for native; IndexedDB if web), conflict handling and routines. Phase 3 links cash-ledger movements to existing expenses. Phase 4 adds isolated payroll and reviewed rules. Phase 5 introduces durable AI suggestion jobs; Phase 6 adds allowlisted scoped reporting, not arbitrary SQL.

Use a modular application plus bounded workers. No microservices or speculative future tables until workload requires them. Choose current supported versions/hosting after platform selection; pin and document tested dependencies.
