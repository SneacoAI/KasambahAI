# Development and operations

Revision 2. Only documentation and PDF-generation utilities exist; no application, schema, services or deployed environments.

## Platform and repository

Resolve the recommended Expo/React Native client versus a web alternative before scaffolding. Domain contracts do not depend on that choice. Do not install both frontends merely because they were discussed.

Proposed layout:
```text
app/                         selected mobile/web routes and screens
src/components/              accessible UI
src/modules/identity/
src/modules/chores/
src/modules/expenses/
src/modules/pantry/
src/modules/kids/
src/modules/home/
src/lib/                     validation, session and provider adapters
server/                      authenticated commands and bounded workers
supabase/migrations/         reviewed reproducible schema
tests/unit/
tests/integration/
tests/e2e/
docs/                        specifications and source reference
memory/                      factual state/handoff
tools/build_client_offer.py  PDF artifact utility only
```

Use the selected framework's standard layout when scaffolding; above names describe boundaries, not installed files. Native UI cannot safely hold privileged server logic. Keep command authorization in backend and enforce database policies even if clients use Data API directly.

## Setup and environments

Verify current official framework/provider setup docs, pin versions and lockfiles. Add actual install/dev/build/test commands only once runnable. Development and staging contain synthetic household/child/receipt data. Production credentials and storage are separate; preview builds must not target production by default.

Configure public service URL/key separately from server-only admin/job secrets. Phone OTP provider and push credentials need setup. Native builds use protected session storage and device tokens; web uses appropriate secure sessions and Web Push. Never expose service credentials in client-prefixed environment variables. AI secrets wait until Phase 5.

## CI and release

Check lint/types, deterministic unit tests, policy/transaction tests and key end-to-end journeys. Test migration fresh apply and upgrade. Use additive compatible changes and forward corrections where rollback would lose data. Validate all reference modules, not only chores.

Record release build/version, configuration changes, test evidence and rollback plan. Native update/store rules and distribution method require current verification after platform choice. Public Google Play/Apple App Store submission is outside the quoted initial deliverable; it needs separate planning.

## Jobs and monitoring

| Job | Initial policy | Evidence |
| --- | --- | --- |
| Task/child occurrence generation | Hourly and on schedule edit, 14-day horizon | Last checkpoint, lag, counts and duplicate protection |
| Notification sender | Every five minutes | Pending age, retry/backoff, invalid destinations, stale cancellation |
| Media orphan cleanup | Daily after grace period | Link recheck, expiry and deleted bytes |
| Retention cleanup | Per confirmed data-class policy | Holds, policy version and deletion result |
| Backup and restore checks | Selected provider coverage | Database plus media restore results |

Use safe request/job IDs and error codes. No raw receipts, child/medicine notes, salary, contact numbers, OTPs or signed links in logs. Avoid leaking sensitive data through screenshot-based monitoring.

## Recovery and retention

Database snapshots may not include object bytes; verify separate media recovery. Restore into a restricted environment before production reliance. Proposed initial pilot recovery objectives: within 24 hours of data and one working day to restore, subject to selected service/client requirements. These are not measured guarantees; financial/child data may require stricter controls.

On uncertain expense/payment or stock command result, inspect saved idempotency result before retrying. Never create a fresh key merely to clear an error. For notification outage, repair and replay with catch-up digests. For access exposure, contain credentials/links, preserve relevant redacted evidence, assess privacy obligations and verify fixes before resuming.

## Operational costs

Monitor hosting/database/storage/egress/SMS/push and later AI consumption with alerts. These are running costs to confirm, not subscription or monetization features. Neither fee nor free service duration is promised in the offer. Apply record-specific retention; do not erase expense receipts or child records through generic chore cleanup.

## PDF offer utility

Use bundled Python/ReportLab via tools/build_client_offer.py. Source client wording is output/pdf/KasambahAI-Client-Offer.md. Render all output pages with Poppler and inspect them after any change. Archived v1 PDF is superseded and must not be sent as the current offer.
