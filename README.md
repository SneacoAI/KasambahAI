# KasambahAI

Household chores, expenses, pantry and children's routines in one owner/helper app.

**Status: documentation and offer only; no application implementation.** Revision 2, 8 October 2026, Asia/Manila.

## Client offer and scope

[Revised PDF offer](output/pdf/KasambahAI-Client-Offer.pdf) and [editable text](output/pdf/KasambahAI-Client-Offer.md). The quoted development fee remains **PHP 5,000** for the expanded first household version. No signatures. Payment, timeline, support, devices/access method and possible service costs remain to be confirmed.

The [client reference](docs/reference/client-app-visualization.png) adds basic expenses/reimbursements, pantry/shopping and Kids to Phase 1. [Detailed analysis](docs/REFERENCE_ANALYSIS.md) distinguishes visible features from proposed defaults. The archived first PDF is superseded.

## Start here

1. [Product brief](docs/PRODUCT.md)
2. [Expanded MVP](docs/MVP.md)
3. [Roadmap](docs/ROADMAP.md)
4. [Architecture](docs/ARCHITECTURE.md)
5. [Backlog](docs/BACKLOG.md)

| Phase | Outcome |
| --- | --- |
| 1 | QR onboarding, owner Home, Chores, Expenses, Pantry, Kids and restricted helper dashboard |
| 2 | Offline reliability, languages, templates and day-off handling |
| 3 | Advanced petty-cash balances and reconciliation |
| 4 | Verified payroll |
| 5 | Human-confirmed AI input assistance |
| 6 | Evaluated AI review and reporting |

## Engineering reference

[QR onboarding](docs/QR_ONBOARDING.md), [data model](docs/DATA_MODEL.md), [workflows](docs/WORKFLOWS.md), [API contracts](docs/API_CONTRACTS.md), [UX](docs/UX.md), [security/privacy](docs/SECURITY_PRIVACY.md), [expenses and money](docs/MONEY_MODULES.md), [Pantry and Kids](docs/PANTRY_KIDS.md), [AI integration](docs/AI_INTEGRATION.md), [testing](docs/TESTING.md), [operations](docs/OPERATIONS.md), [decisions](docs/DECISIONS.md), [risks](docs/RISKS.md), and [sources](docs/SOURCES.md).

## Continuity

[AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md), [MEMORY.md](MEMORY.md), [current state](memory/PROJECT_STATE.md), [handoff](memory/HANDOFF.md), and [changelog](CHANGELOG.md).

Latest frontend recommendation is React Native + Expo/TypeScript for future Android/iOS distribution; selection is pending. Supabase is the proposed backend. Domain contracts are platform-independent. The original PWA-only assumption is superseded. No cloud resources have been provisioned.
