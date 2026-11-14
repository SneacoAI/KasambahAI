# Development handoff

Updated 13 November 2026. Read [AGENTS](../AGENTS.md), [MEMORY](../MEMORY.md), [state](PROJECT_STATE.md), [MVP](../docs/MVP.md), [backlog](../docs/BACKLOG.md) and [design brief](../docs/project-brief.md).

## Where the work stopped

Session ended at a usage limit, mid-slice 1A. The backend for accounts, QR joining, private media and chores is implemented and tested. The app has its theme, API layer and shared components but **no screens yet**: `src/app/` does not exist, so the app does not run.

## Next steps, in order

0. The look was rebuilt on 14 November 2026 in direction "Agos" after the owner rejected the first build (ADR-021; details in `docs/project-brief.md`, section "Direction change: Agos"). Chore detail, review sheets, QR invite, inbox and account inherit the new shared styles but were not re-walked after the restyle. Helpers is now an owner tab; the QR screen is `/invite`.
1. Slice 1A is built and was walked through in a browser on 13 November 2026 (owner sign-in, household, QR invite, helper join, chore, photo with a forced upload failure and retry, redo, approval, access off and on). Evidence and gaps: Verification table in `docs/project-brief.md`.
2. Not yet exercised: anything that needs a real phone (QR camera scan, camera capture, permission refusal, push), the expired-QR screen, skip/restore/reassign/report-a-problem sheets, inbox and account edit. Run these on a device with Expo Go or a dev build.
3. Known gaps in the slice: reminders/outbox and push are not built; orphaned pending uploads are not cleaned up; an unused QR code is not revoked when the owner leaves the invite screen (it expires in 10 minutes; five may be open at once); strings are not centralised; the chore form does not move focus to the first invalid field.
4. Next in the backlog: P1-07 expenses and reimbursements, then pantry/shopping, Kids, integrated Home, then M1-M12 verification.
5. Browser testing with two people needs two origins, because a browser keeps one session per origin: owner on `http://localhost:8081`, helper on `http://127.0.0.1:8081`. Both are allowed by the photo-check function locally.

## Local environment

`npm run db:start` (Docker required), `npm test`, `npm run test:db`. `.env` holds the local URL and publishable key and is git-ignored; see `.env.example`. Local phone sign-in works only for the eight synthetic numbers in `supabase/config.toml` (`[auth.sms.test_otp]`); that is a local test facility, not SMS delivery. A real SMS provider, a hosted Supabase project and real devices are all still missing.

## Preserve boundaries

Unchanged from before: QR is enrollment, not login; review defaults off; Paid is a record, not a transfer; helpers see only their own and explicitly shared records; no AI, payroll, offline queue or store release.
