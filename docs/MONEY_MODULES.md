# Expenses now; advanced cash and payroll later

Revision 2: **basic Expenses/Reimbursements is included in Phase 1 and the PHP 5,000 offer**. Advanced cash float is Phase 3. Payroll is Phase 4.

## Phase 1: submit, review, record payment

Helper submits their own purchase using receipt camera/gallery and manually entered amount, purchase date, category and description. Merchant and itemization may be added. Where no receipt exists, require an explanation and itemization. Owner can create a direct-household expense or a reimbursement record.

Owner sees All/Pending/Approved/Paid, pending count and amount, receipt detail, submitter, date and category. Owner approves, requests correction or declines with a reason. Helper sees own submitted records/status and review reason, not household totals or other claims.

### State and correction rules

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> pending: submit validated revision
    pending --> needs_correction: owner requests changes
    needs_correction --> pending: submit new revision
    pending --> declined: owner records reason
    pending --> approved: owner accepts exact revision
    approved --> paid: owner records settlement
    approved --> voided: owner cancels with reason
    paid --> voided: owner records correction and settlement reversal
```

Drafts can be edited; submitted revisions and decisions are immutable. Reviewing an older revision is rejected. Approve and mark-paid are owner-only, version-checked, idempotent transactions. A direct-household expense still has an explicit acceptance/payment record.

Phase 1 supports one full settlement per accepted expense. Record amount, date, method and optional reference; do not integrate actual payment. Partial payments, multiple reimbursees, refunds and bank sync are future extensions. To correct an accepted amount, owner voids with a reason and creates a linked replacement revision/record for review. Preserve settlement reversal history for already-paid records. No silent rewriting or automatic wage offsets.

### Exact money and report definitions

Store PHP in integer centavos (bigint), positive expense amounts and explicit reversal types. API values are integer decimal strings, e.g. "85000" for PHP 850.00.

- Pending count/total: current state pending only.
- This month's spending: approved or paid current expense amounts, selected by purchase_date within the household-local month. This is accepted spending, not bank cash flow.
- Paying an already-approved expense changes settlement state only; do not add its amount again.
- Current-period comparison: month-to-date versus the same elapsed local days of the previous month, clamped to that month's length; label the basis. If previous total is zero, show no percentage/new spending rather than infinity.
- Chart: weekly date buckets within the displayed month; sum equals displayed monthly total.
- Declined/voided/pending/draft/correction amounts are excluded from accepted spending. Paid reversal/void records remain visible in history.
- Owner alone sees household aggregates. A helper's own claims total is not the household total.

Example: pending claims PHP 850 and PHP 400 produce pending PHP 1,250. Approve the PHP 850 claim: pending becomes PHP 400 and accepted spending PHP 850. Mark it paid: spending remains PHP 850. Replayed approval/payment changes nothing.

### Scope limits

No receipt AI, transfers, bank integration, inferred fraud decisions or advanced cash account balances. Photo upload is evidence for owner review, not proof of authenticity. No inventory changes from approving a receipt.

## Phase 3: advanced petty-cash float

Owner records funds given to a custodian, expenses funded by that account, cash returns and reconciliation. Add append-only signed cash entries and linked corrections; account balance is posted movements, not expense approval totals.

Reuse the Phase 1 expense ID and distinguish reimbursement from float-funded purchase. A linked purchase must never become both a personal reimbursement and a float outflow without an explicit corrective workflow. Top-ups and reimbursements are funding/settlement movements, not new household spending.

Use transactional account locks, idempotency and unique reversal/source links. Reconcile actual cash against ledger; record discrepancies rather than silently fixing history. No wage deductions. Example: PHP 3,000 top-up less PHP 580 and PHP 120 expenses = PHP 2,300; reverse PHP 580 and replace with PHP 850 -> PHP 2,030.

Exit: exact concurrent/retry fixtures and independently reconciled pilot period.

## Phase 4: payroll

Employment profile; effective pay agreements; explicitly confirmed attendance and leave; separate bale ledger and agreed repayments; effective-dated reviewed official rules; deterministic draft/finalized payroll; payslips and recorded payout/acknowledgment/dispute.

Chore and child-task activity never determine attendance or deductions. Store input snapshots, rule source/effective/retrieval/review dates, version hashes and exact rounding. Missing/unverified/overlapping rules block finalization. Finalized runs remain immutable; adjustments preserve history. Payroll settlement is not a bank transfer.

Verify current applicable Domestic Workers Act/implementing requirements, regional wages, SSS, PhilHealth, Pag-IBIG, leave/13th-month calculations and valid deduction rules with appropriate independent review. See [SOURCES.md](SOURCES.md). No legal rates are assumed here.

Exit: boundary/rounding/duplicate tests and two independently checked parallel payroll periods. No agency filing or remittance integration is included.

## Command validation clarification — 15 November 2026

Mutable chore commands require a non-null expected row version. A repeated command key must match the persisted actor and business details; changed details are rejected with `idempotency_key_reused`, rather than reported as successfully saved. This applies to payment dates/method/references, stock quantities/reasons/notes, shopping quantities/restock choice, chore submission notes/photos/capture time and issue reason/photo. Current authorization remains required. Numeric entry accepts plain digits or correctly grouped thousands separators; ambiguous punctuation must not silently change an amount.
