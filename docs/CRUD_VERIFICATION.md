# CRUD and click-through verification

Updated 17 November 2026 (Asia/Manila). Local browser only; no real-phone or production claims.

## Observed through the UI on 15 November

Owner signed in with the configured synthetic OTP account. Pantry: created QA Flour (2.5 kg, threshold 1); missing category correctly blocked the first save; selected category and saved; opened its detail; renamed it QA Flour edited; changed stock to 0.5 kg; observed Low stock and adjustment history; added it to shopping; marked 2 kg bought without restocking; returned to the shelf and confirmed quantity remained 0.5 kg; archived the synthetic item and returned to Home, whose low-stock count decreased. Existing demo records were not reset.

## Code fixes on 16 November

- Chore and expense custom-date fields now validate what is typed instead of retaining a previous valid date when input is malformed. Existing custom dates are displayed when editing.
- Expense connection errors no longer claim nothing was sent: the server may have saved before the response was lost.
- Shopping purchase failures keep the sheet, quantity and retry key; errors appear inside the sheet. Both purchase actions are disabled while saving, with a synchronous guard against overlapping commands.
- Shopping-list read failures show an error/retry control rather than an empty-list success state.
- New pantry-item instructions explain existing category grants rather than promising privacy.

Typecheck and lint pass after these changes; 80 domain tests passed during this session. These are code checks, not proof of the modified screen flows.

## Historical interruption — 16 November (resolved)

Docker Desktop is stopped (Docker engine pipe unavailable). The owner/helper CRUD continuation cannot reach the database. The developer has been asked to start Docker per the handoff preference; do not start it or reset data silently. The web development server was started on port 8081.

Once the local stack is available, verify custom-date rejection and edit prefilling, purchase failure/retry and double-click behavior. Then finish expense create/correction/resubmit/approve/payment/decline/void including receipt upload; child profile/notes/plans/create/edit/archive, event complete/reopen and helper restrictions; chore create/edit/archive, submit/review/redo/skip/restore/reassign/problem; account/inbox and invite lifecycle. Record each observed result separately. Earlier backend tests do not count as clicks.

## Additional observed results — 16 November

After the developer started Docker, the owner session loaded and the helper signed in separately at 127.0.0.1. The photo-finalization container had exited after restart; restarted only that existing container, without resetting data.

| Flow | Observed result |
| --- | --- |
| Expense malformed custom date | Save refused with a date validation message; corrected date saved as Nov 13 |
| Owner expense correction | Created PHP 12.50 synthetic expense, requested correction, opened editor with original custom date visible, changed itemization, resubmitted; prior revision stayed visible |
| Approval/payment/void | Approved corrected revision, recorded cash payment, then voided with reason; UI showed payment reversal and retained history |
| Helper claim | Helper submitted PHP 23.50 claim; owner opened and declined it; helper reload displayed decline and reason |
| Claim visibility | Helper claims list excluded the owner's newly created household expense |
| Receipt upload | Synthetic image selected through gallery, uploaded and finalized; saved expense displayed receipt image |
| Child profile | Created QA Child with synthetic school; changed grade from Grade 1 to Grade 2; updated grade displayed |
| Helper Kids view | Displayed assigned school events and shared meal note, excluding unassigned medicine events |

The subsequent continuation found both the web server and Docker stopped again. Restarted the web server and asked the developer to reopen Docker. Child note create/edit/share/archive, activity plans and chore exception flows are still pending. No browser evidence is claimed for these remaining paths.

Further code correction: owner Kids schedule/notes and helper shared notes now show failed reads as errors with retry controls instead of empty or absent records. Typecheck/lint verification is recorded in the handoff; runtime failure-state testing remains pending.

## Observed continuation — 16–17 November

The developer reopened Docker. The following use only synthetic demo/test records; these are browser observations, separate from database tests.

| Flow | Observed result |
| --- | --- |
| Child notes | Created private note, edited wording and shared with one helper; helper saw it; owner revoked access and helper reload no longer showed it; removed note and saw empty state |
| Child activities | Created one-time assigned activity; helper completed with note; owner saw completion and reopened with reason; helper saw To do; owner changed title/time and removed plan; child schedule became empty |
| Child archive | Archived synthetic child; it disappeared from child selector |
| Chore date validation | Invalid custom date refused; corrected date created the chore |
| Review cycle | Helper submitted without optional photo; waited for review; owner requested redo; helper saw reason and resubmitted; original attempt retained; owner approved to Done |
| Chore exceptions | Post-approval redo, skip with reason, restore, reassignment; previous helper reload displayed Not available to you |
| Same-day edit | Initial edit failed because RPC defaulted to tomorrow; fixed caller to pass household date; after date rollover/reload, saved current-day edit and changed instructions/review mode on the same occurrence |
| Problem lifecycle | Helper reported missing cloth; owner saw report and resolved with reply; history retained both messages; helper completed standard task immediately without review |
| Chore archive | Confirmation succeeded and Home activity recorded archive; completed history and earlier redo remained, as server policy specifies; corrected overbroad confirmation wording |
| Account | Saved synthetic role label; reload preserved it; restored original blank label |
| Inbox | Completion notification opened correct occurrence and lost New state; Mark all as read removed remaining New states and Home unread badge |
| QR invitation | Generated QR, displayed manual fallback code, cancelled; screen showed QR no longer valid. No phone scan or new-member redemption in this pass |

Screenshot: `output/verification/chore-completion-2026-11-17.jpg` (local ignored artifact).

### Fixes and verification

- Same-day edit passes an explicit effective date; database regression verifies an unsubmitted one-time occurrence is updated without duplication.
- Kids forms retain inputs on errors and show an in-sheet banner. A synchronous guard blocks overlapping commands; archive/remove buttons disable while busy. Failure injection not yet exercised through the browser.
- Earlier photo-free attempts are labelled Earlier submission. Archive wording now explains retained older/submitted/problem/redo work.
- `npm run check`: passed token sync, typecheck, lint and 80 domain tests. `KASAMBAHAI_SKIP_RESET=1 npm run test:db -- tests/db/command-validation.test.ts`: 2 passed. No reset.

### Remaining verification (not passed by inference)

- Lost-response/retry and rapid-double-click injection for purchase and Kids forms; read-error retry screens.
- Each School/Meals/Medicine note variant, medicine acknowledgment and owner-only restrictions exercised through UI (database tests are separate).
- Chore reference/completion photo upload through UI and real camera permissions; receipt gallery upload was already observed.
- New-member QR redemption, reconnect and helper deactivate/reactivate UI. The scanner's local camera checks passed on 14 December 2026. Live preview and redemption await the [production QR ingress rollout](OPERATIONS.md#production-qr-ingress-rollout) and physical phone checks.
- Phone layouts, hosted backend, production migration and full M1–M12 acceptance evidence.

Known follow-up: shared child notes currently show the category/title but not the child's first name; evaluate multi-child disambiguation without broadening child-profile access. Create-note/profile retries also need deliberate lost-response testing before claiming retry safety.
