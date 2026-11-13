# Development handoff

Read [AGENTS](../AGENTS.md), [MEMORY](../MEMORY.md), [state](PROJECT_STATE.md), [reference analysis](../docs/REFERENCE_ANALYSIS.md), [MVP](../docs/MVP.md) and [backlog](../docs/BACKLOG.md).

## Current change

On 10 October 2026, the user reduced the quotation to PHP 5,000 with the same expanded feature scope. Use the current PDF, not archived offers.

The user's visualization expands first delivery from chores to a household system. PHP 5,000 offer now includes basic Home/Chores/Expenses/Pantry/Kids and helper account. Do not use the archived old offer or old exclusions.

## Next steps

1. Reinspect files; application implementation has not begun.
2. Resolve frontend/pilot access: Expo/React Native is latest recommendation, not an explicit confirmed choice. Verify current packages/docs.
3. Start P1-01/02 with synthetic data. Prove QR/name/mobile/verification/dashboard synchronization, camera formats and notifications on agreed devices.
4. Implement memberships and record grants before real expense/child information.
5. Build 1A chore slice including optional review; then expense review/settlement/spending, pantry/shopping, child records/events and integrated Home.
6. Use full M1-M12 acceptance before claiming first release. No delivery date is committed.

## Preserve boundaries

QR is enrollment, not daily login. Default chore review off, but Needs Review works when enabled. Paid means recorded settlement, not money sent. Helpers see own claims, not household finances; child/pantry permission is explicit. Medicine records are owner-entered notes/reminders, with no clinical advice or verified-dose inference. Camera/gallery stay available.

Advanced cash float and payroll are later; manual receipt/stock/child workflows are included now. No AI, offline queue or public store publication in first offer. Do not collect or log private child/receipt data for tests.

## Session reporting

Update exact package IDs, behavior, files/migrations, executed checks/results, known defects and next action. Distinguish proposed defaults from actual implementation. Never write secrets or household personal details into memory.
