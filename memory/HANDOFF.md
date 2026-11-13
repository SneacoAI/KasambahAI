# Development handoff

Updated 13 November 2026. Read [AGENTS](../AGENTS.md), [MEMORY](../MEMORY.md), [state](PROJECT_STATE.md), [MVP](../docs/MVP.md), [backlog](../docs/BACKLOG.md) and [design brief](../docs/project-brief.md).

## Where the work stopped

Session ended at a usage limit, mid-slice 1A. The backend for accounts, QR joining, private media and chores is implemented and tested. The app has its theme, API layer and shared components but **no screens yet**: `src/app/` does not exist, so the app does not run.

## Next steps, in order

1. Style tile is on its third version (13 Nov 2026): the owner changed the palette to a pure white page and light aquamarine actions (ADR-020). It awaits a final yes before screens are built. Any further change: edit `docs/design-tokens.css`, then `npm run tokens`.
2. Write routes under `src/app/` (Expo Router; in SDK 58 import tabs from `expo-router/js-tabs`): gate `index`, `(auth)` welcome/phone/verify, `join` (QR scan with `expo-camera` `CameraView` plus paste-code fallback), `(setup)` join-confirm and create-household, owner tabs Home and Chores, chore create/edit, occurrence detail with review and owner actions, helpers list and QR invite screen (poll every 5 s), helper My tasks and photo submission, inbox, account. Wireframes and the state table are in `docs/project-brief.md`.
3. Run `npm run typecheck`, `npm run lint`, `npx expo export --platform web`, then the full journey in a browser against the local stack.
4. Fill the Verification table in `docs/project-brief.md` and the originality gate in `docs/reference-register.md`.
5. Continue the backlog: P1-07 expenses onward. Reminders/outbox, push, and orphan-upload cleanup are not built.

## Local environment

`npm run db:start` (Docker required), `npm test`, `npm run test:db`. `.env` holds the local URL and publishable key and is git-ignored; see `.env.example`. Local phone sign-in works only for the eight synthetic numbers in `supabase/config.toml` (`[auth.sms.test_otp]`); that is a local test facility, not SMS delivery. A real SMS provider, a hosted Supabase project and real devices are all still missing.

## Preserve boundaries

Unchanged from before: QR is enrollment, not login; review defaults off; Paid is a record, not a transfer; helpers see only their own and explicitly shared records; no AI, payroll, offline queue or store release.
