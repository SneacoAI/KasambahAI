# Architecture decisions

Revision 2, 8 October 2026. Selected design defaults are not implemented facts.

| ID | Decision | Status and rationale |
| --- | --- | --- |
| ADR-001 | Full reference in Phase 1 | Supersedes chores-only first release; user explicitly requested all depicted features |
| ADR-002 | Mobile-first; latest Expo/React Native recommendation | Platform selection pending; iPhone frames do not establish public store scope |
| ADR-003 | TypeScript and proposed Supabase backend | Not provisioned; original Next.js-only assumption superseded |
| ADR-004 | Modular application plus bounded jobs | Avoid premature microservices |
| ADR-005 | Workspace + per-record permissions | Needed now for finances, pantry and child records |
| ADR-006 | Separate definitions/occurrences/submissions/reviews | Preserve recurrence and correction history |
| ADR-007 | Optional review_required, default false | Supersedes absolute no-review-state plan; implements Needs Review without universal approval |
| ADR-008 | Camera and gallery permitted | Consistent with upload requirement; no truth guarantee |
| ADR-009 | Phone OTP recommendation | Verify delivery before commitment; no custom weak PIN login |
| ADR-010 | In-app inbox plus platform-specific push | Exact adapter selected with platform; private notification text |
| ADR-011 | Phase 1 online save; Phase 2 durable offline | Explicit unsaved/queued/conflict states |
| ADR-012 | Separate chores, child events, attendance, expenses and payroll | No task-derived deductions or attendance |
| ADR-013 | Phase 1 expense revisions/settlements; later cash ledger | Receipt reimbursement now; advanced float is Phase 3 |
| ADR-014 | AI suggestions only in later phases | No employment/clinical decisions or automatic writes |
| ADR-015 | Owner QR -> name/mobile -> dashboards | User-defined flow; one-use expiry/OTP are proposed security defaults |
| ADR-016 | Manual pantry quantities, units and thresholds | Purchase/restock explicit and idempotent; no hidden receipt/meal deduction |
| ADR-017 | Basic five-tab Kids module | Owner-entered information, explicit sharing, no medical/school integrations |
| ADR-018 | PHP 5,000 offer retains expanded basics | Price reduced by user on 10 October 2026; scope unchanged; no invented schedule/support |
| ADR-019 | Shared definitions for all dashboard counters | Reference samples inconsistent; production data/query is authoritative |
| ADR-020 | Pure white page and light aquamarine actions | Owner decision on reviewing the style tile, 13 November 2026. Supersedes the cream/burgundy wording in CR-12, M12 and UX.md; pastel module tiles, rounded cards and tab navigation are unchanged. Values and contrast evidence: `docs/design-tokens.css`, `tests/domain/tokens.test.ts` |
| ADR-021 | Visual direction "Agos" replaces "Kalendaryo" | Owner rejected the first build as flat and dated, then chose Agos from three sketches (13 November 2026). Greeting, day ring, day timeline, borderless tinted surfaces, floating menu; Bricolage Grotesque replaces Encode Sans Condensed. Function, data and permissions unchanged. Evidence: `direction-board.html`, `style-tile.html`, `docs/project-brief.md` |

Record replacement rationale, migration impact, affected specs and evidence when changing decisions. No legal rates, exact package versions, native distribution commitment or delivery deadline is established here.
