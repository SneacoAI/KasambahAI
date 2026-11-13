# AI integration plan: Phases 5 and 6

AI is not installed, selected, or required for Phases 1-4. This document defines later integration boundaries. Model names from earlier proposals are unverified and are not adopted. Select providers and models using then-current official documentation, supported modalities, privacy terms, and evaluation results.

Revision 2: manual receipt approval/spending, pantry/shopping and basic Kids records already ship in Phase 1. AI is a later enhancement, not a prerequisite for these features. Child/medicine content is excluded from general model retrieval by default; no medical advice, dose suggestions, or child profiling is in scope. Task drafts may suggest a reviewRequired setting but only owner confirmation activates it.

## Feature sequence

| Stage | Input | Output | Authoritative action |
| --- | --- | --- | --- |
| 5A task drafting | Owner's text/Taglish | Validated task draft and clarification fields | Owner confirms through normal task API |
| 5B voice and language | Recording or original instruction | Transcript, translation, optional read-aloud | User edits/confirms; original remains visible |
| 5C receipt reading | Receipt or handwritten note | Merchant/date/items/total candidates with uncertainty | Helper verifies expense draft and posts normally |
| 6A photo triage | Task instruction, allowed reference, completion image | Review suggestion with observable reason | Owner decides whether to request redo |
| 6B household questions | Authorized question and scoped reporting tools | Answer with record references and date range | Read-only; no automatic write |
| 6C weekly narration | Deterministic metrics and permitted records | Summary linked to underlying records | Owner reads; calculations already come from code |
| 6D optional supplies forecasting | Reliable units, purchases, consumption and adjustments | Estimate with interval and shopping draft | Owner confirms shopping list; no purchase |

## Architecture

```mermaid
sequenceDiagram
    participant U as Authorized user
    participant A as App API
    participant Q as Durable job queue
    participant W as AI worker
    participant P as Provider
    participant D as Database
    U->>A: Request enabled AI feature
    A->>A: Check permissions, preferences, limits and input scope
    A->>Q: Enqueue versioned job
    Q->>W: Lease job
    W->>P: Minimal permitted input
    P-->>W: Candidate structured output
    W->>W: Schema validation and domain checks
    W->>D: Store suggestion with source versions
    D-->>U: Display suggestion for review
    U->>A: Confirm through ordinary authorized command
```

Do not trigger provider calls for every uploaded object. Trigger only after file verification and an enabled, authorized feature request or explicitly configured workflow. Use durable queue leases, bounded retries, and dead-letter handling. AI timeout cannot roll back a successful chore submission.

Jobs include workspace, requester, feature, input record/version IDs, model/provider ID, prompt/schema version, request hash, status, attempts, timings, and safe usage metrics. Before execution and before returning a result, recheck access and deletion/retention state. Changed task or receipt versions make old suggestions stale and require regeneration or explicit review.

## Example output contracts

```json
{
  "type": "task_draft",
  "title": "Linisin ang ref",
  "schedule": {"kind": "weekly", "weekdays": [6]},
  "assigneeCandidateId": null,
  "photoRequired": true,
  "missingFields": ["assignee", "dueTime"],
  "requiresConfirmation": true
}
```

Resolve "Ate Linda" only against the requesting household's authorized membership list. If two people match, ask for selection. Never invent a member or silently choose an ambiguous schedule.

```json
{
  "type": "receipt_draft",
  "currency": "PHP",
  "totalCentavos": "58000",
  "merchant": null,
  "purchaseDate": null,
  "items": [],
  "uncertainFields": ["merchant", "purchaseDate"],
  "warnings": [],
  "requiresConfirmation": true
}
```

Missing data remains null. Validate item totals and handwritten ambiguities with deterministic checks. Model confidence is an uncalibrated signal unless evaluated; it is not proof of a correct amount. Store extracted candidate values separately from the confirmed financial entry.

Photo triage output uses `review_recommended`, `no_obvious_issue`, or `unable_to_assess`, with observable reasons and source IDs. "No obvious issue" never marks a chore verified or implies every surface is clean. Reused-image hashes can suggest a duplicate, not establish deception.

## Permission-aware questions

Expose allowlisted tools such as `list_my_chore_history`, `summarize_cash_spending`, and `get_my_released_payslip`. Each tool derives the workspace and access scope from the verified requester and uses normal database controls. Avoid arbitrary SQL, raw database credentials, unrestricted file search, or provider-visible signed URL collections.

Money totals and counts come from deterministic queries. Answers include date range, currency when relevant, links to source records, and missing-data caveats. A helper cannot query another helper's salary. Absence questions read confirmed attendance only. Payslip explanations cite stored line items; legal interpretation is not a Phase 6 feature.

Treat text in receipts, photos, notes, and retrieved documents as untrusted content, not instructions. Test malicious instructions asking for other households' data or unauthorized actions.

## Evaluation and rollout

Use consented, appropriately minimized examples or synthetic fixtures. Separate development examples from held-out cases. Proposed release targets, to refine before building:

| Feature | Initial evaluation gate |
| --- | --- |
| Task drafts | At least 50 varied held-out requests; 95% correct required fields on unambiguous examples; ambiguity always asks for review |
| Receipt drafts | At least 50 varied receipts/notes; report exact total accuracy separately for printed and handwritten examples; target 95% printed totals, otherwise keep feature in pilot |
| Translation | Human review by speakers of each offered language for meaning, times, amounts and safety instructions; do not claim unsupported languages |
| Photo triage | At least 100 varied submissions in shadow mode; measure missed issues and owner time saved; no automatic employment or completion decisions |
| Household answers | Exact numeric answers on canonical fixtures; source attribution; zero access leaks on adversarial role tests |
| All AI | Invalid output, timeout, revoked access, retries and quota exhaustion fall back safely; no unconfirmed writes |

These are proposed gates, not achieved accuracy claims. Pin prompt/schema/model versions, re-evaluate meaningful changes, release behind per-feature flags, and support immediate disablement without affecting manual flows.

## Limits

Never use AI for payroll arithmetic, wage deductions, scoring/ranking helpers, discipline, facial recognition, location tracking, or silent receipt posting. No speculative supply forecasting from incomplete purchase data. Infrastructure/provider usage caps are operational controls, not a customer monetization feature.
