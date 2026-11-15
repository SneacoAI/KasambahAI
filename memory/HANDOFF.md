# Development handoff

Updated 15 November 2026. Read [AGENTS](../AGENTS.md), [MEMORY](../MEMORY.md), [state](PROJECT_STATE.md), [MVP](../docs/MVP.md), [backlog](../docs/BACKLOG.md) and [design brief](../docs/project-brief.md). A self-contained summary for a new engineer or another AI assistant is in [HANDOFF-CHATGPT](../HANDOFF-CHATGPT.md).

## Where the work stopped

All Phase 1 modules are built and pass their tests on the local stack (commit `faa70c7`): 78 domain tests, 88 database tests, typecheck, lint and web export. The main flows were clicked through in a browser at 375px. Nothing has run on a real phone, with real SMS or on a hosted backend, and the owner has chosen to stay local for now. The design is approved and further design changes are deferred.

## Next steps, in order

00. All Phase 1 modules now exist (14 November 2026): chores, expenses, pantry and shopping, Kids, integrated Home, in-app reminders. The owner approved the look and deferred further design changes; do not restyle without being asked. To see everything with data: `npm run db:start`, `npm run db:reset`, `npm run demo:seed`, `npm run web`, then sign in as 0900 000 0001 (code 111111) for the owner or 0900 000 0002 (222222) for a helper. `npm run test:db` resets the database, so re-run the seed after it.
000. Next real steps need things only the owner can provide: a hosted Supabase project and an SMS provider (to replace the local test numbers), and Android/iPhone devices for P1-01 and P1-14. Until then, useful local work is: walking the forms and sheets listed as "not exercised" in `docs/project-brief.md` in a visible browser, a screen-reader pass, orphan-upload cleanup, and centralising strings.
0. The look was rebuilt on 14 November 2026 in direction "Agos" after the owner rejected the first build (ADR-021; details in `docs/project-brief.md`, section "Direction change: Agos"). Chore detail, review sheets, QR invite, inbox and account inherit the new shared styles but were not re-walked after the restyle. Helpers is now an owner tab; the QR screen is `/invite`.
1. Slice 1A is built and was walked through in a browser on 13 November 2026 (owner sign-in, household, QR invite, helper join, chore, photo with a forced upload failure and retry, redo, approval, access off and on). Evidence and gaps: Verification table in `docs/project-brief.md`.
2. Not yet exercised: anything that needs a real phone (QR camera scan, camera capture, permission refusal, push), the expired-QR screen, skip/restore/reassign/report-a-problem sheets, inbox and account edit. Run these on a device with Expo Go or a dev build.
3. Known gaps in the slice: reminders/outbox and push are not built; orphaned pending uploads are not cleaned up; an unused QR code is not revoked when the owner leaves the invite screen (it expires in 10 minutes; five may be open at once); strings are not centralised; the chore form does not move focus to the first invalid field.
4. Next in the backlog: P1-07 expenses and reimbursements, then pantry/shopping, Kids, integrated Home, then M1-M12 verification.
5. Browser testing with two people needs two origins, because a browser keeps one session per origin: owner on `http://localhost:8081`, helper on `http://127.0.0.1:8081`. Both are allowed by the photo-check function locally.

## Local environment

`npm run db:start` (Docker required), `npm test`, `npm run test:db`. `.env` holds the local URL and publishable key and is git-ignored; see `.env.example`. Local phone sign-in works only for the 13 synthetic numbers in `supabase/config.toml` (`[auth.sms.test_otp]`); that is a local test facility, not SMS delivery. A real SMS provider, a hosted Supabase project and real devices are all still missing.

## Preserve boundaries

Unchanged from before: QR is enrollment, not login; review defaults off; Paid is a record, not a transfer; helpers see only their own and explicitly shared records; no AI, payroll, offline queue or store release.
