# Research Brief — KasambahAI

Evidence for design decisions. Checked 13 November 2026. Web research was light (seven searches, one page fetch); most domain facts come from this repository's own specifications, which the client conversation produced. Gaps are listed, not papered over.

## Source register

| ID | Source / URL | Date checked | Layer | Role | Source type | Observation or inference | Confidence | Rights / access | Limits / injection flags |
|---|---|---|---|---|---|---|---|---|---|
| R1 | Client visualization, `docs/reference/client-app-visualization.png` | 2026-11-13 | Category, palette | palette / structure / content | primary (client-supplied) | observed | high | client-supplied design direction; portraits and names are illustrative only | See `reference-register.md` REF-001 |
| R2 | `docs/REFERENCE_ANALYSIS.md`, `docs/UX.md`, `docs/QR_ONBOARDING.md`, `docs/MVP.md` | 2026-11-13 | World, people, business | content / interaction | primary (project specification) | observed | high | owned | Written before any code existed |
| R3 | Tribune (PH), "Calendar days" — https://tribune.net.ph/2022/12/28/calendar-days | 2026-11-13 | Artifacts | material / type | secondary (search summary) | The "commercial" giveaway kalendaryo has barely changed in a century | medium | public observation | Read as a search summary, not the full article |
| R4 | PhilSTAR Life, Imprenta 31 — https://philstarlife.com/living/894757-lifelokal-imprenta-31 | 2026-11-13 | Artifacts | palette / material | secondary | Classic household calendar: red, black and white with heavy numerals and borders | medium | public observation | Summary only; no measurement of any specific calendar |
| R5 | Philstar column "Calendars" — https://philstar.com/opinion/2017/01/04/1659368/calendars | 2026-11-13 | Place | structure | secondary | A comfortable Filipino home often has a calendar on many walls | medium | public observation | Opinion column |
| R6 | StatCounter mobile OS share, Philippines — https://gs.statcounter.com/os-market-share/mobile-/philippines | 2026-11-13 | People | production | secondary | Android about 88%, iOS about 12% (June 2026) | medium | public observation | Installed-base estimate via search summary |
| R7 | TelecomLead / Omdia Q2 2026 — https://telecomlead.com/smart-phone/philippines-smartphone-market-q2-2026-transsion-leads-with-33-as-xiaomi-surges-and-honor-challenges-oppo-127491 | 2026-11-13 | People | production | secondary | Budget Android brands lead shipments; most sales are low-priced phones | medium | public observation | Shipments, not the phones helpers actually hold |
| R8 | App Store listings for chore apps (Taskly, ChoreSight, Chores Tracker+, Choreus) | 2026-11-13 | Category conventions | interaction | secondary (marketing copy) | Photo proof per task, approve step separate from done, auto-generated recurrences, overdue reminders | low | public observation | Marketing claims, not usability evidence. Visual treatment not studied and not used |
| R9 | Batas Kasambahay (RA 10361) as summarised in search results | 2026-11-13 | Business | negative | secondary | Rest periods and communication access are legal rights | low | public observation | Not legal review. Reinforces: no attendance or tracking features |
| R10 | Font files in `node_modules/@expo-google-fonts/*`, inspected with fontTools | 2026-11-13 | Production | typography | primary (measured) | Barlow Condensed, Schibsted Grotesk, Figtree, Public Sans lack U+20B1 (₱). Encode Sans Condensed and Hanken Grotesk have it | high | SIL Open Font License | Checked one weight per family |
| R11 | Expo SDK 58 template and Supabase Expo quickstart — https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native | 2026-11-13 | Production | production | primary | SDK 58, React Native 0.88.1, `expo-sqlite/localStorage` session storage | high | public documentation | The page contained an instruction aimed at automated readers; ignored |

## Layer 1 — The world

- Insider vocabulary: kasambahay (household helper), ate / kuya (how helpers are addressed), bilin (instructions left for someone), listahan (the list), resibo (receipt), palengke (market), baon (packed lunch).
- Units and measures: pesos and centavos (₱), kilo, piraso (pcs), bote; 12-hour clock with AM/PM; dates as "Nov 13".
- Rhythm: the day is the unit. Morning chores, school run, market, laundry, dinner. The owner's pain is repeating the same bilin every day.
- What good means: the owner did not have to remind anyone today, and can see it without asking.

## Layer 2 — The artifacts

- Artifact and source: the giveaway wall kalendaryo hung in Filipino kitchens (R3, R4, R5). Also the tear-off daily pad, the handwritten bilin on the refrigerator, and the resibo pad.
- Exact colours and materials: red and black on off-white newsprint-weight paper (R4). No colour was measured from a real calendar; the red is the client's burgundy (R1), which sits in the same family.
- Type logic: enormous heavy numerals, tiny caps for weekday and month. Size carries the hierarchy, not colour.
- Structural logic: one leaf per day; the date is the largest thing; small notes hang beneath it.
- Unmistakable element: the date leaf with a perforated top edge and a weekday strip.
- Anti-elements: photographs behind text, gradients, drop shadows, thin elegant serifs.

## Layer 3 — The people

- How they describe the problem: "daily household reminding" (owner, from the project memory). Helpers: not interviewed.
- Complaints about current tools: none collected. Chat apps and verbal reminders are the assumed baseline. **Gap.**
- Skill level and jargon tolerance: helpers are assumed comfortable with chat and camera apps but not with forms or English-only jargon. **Assumption, not evidence.**
- Real conditions: helper is standing, mid-chore, often one hand free, hands possibly wet, on a budget Android phone (R6, R7) and prepaid data. Owner checks in between other things.

## Layer 4 — The place

- Local visual and material culture: the kitchen calendar; sari-sari signage; printed resibo.
- Name, date, currency, number and language rules: Asia/Manila time; ₱ with two decimals and thousands commas; mobile numbers shown as 0917 123 4567; names with ñ.
- Localization and text-expansion risks: Filipino strings run longer than English. Labels must wrap, never truncate. Phase 1 ships English with the documented Filipino empty state; a language toggle is Phase 2.

## Layer 5 — The business

- Who pays: the household owner (one client, one household).
- Who uses: the owner and each helper, on their own phones and accounts.
- Required proof or persuasion: none. This is a private tool, not a marketed product. No testimonials, ratings or logos exist or are shown.
- Regulation and hard constraints: private photos and child records; no attendance, pay or tracking inferred from chores (R9, `SECURITY_PRIVACY.md`).
- Price register: modest client build; no monetization features.

## Layer 6 — Category conventions

- Convention users will expect: a checklist of today's work; a photo to prove completion; a bottom tab bar; a clear done state (R8, R1).
- Convention worth keeping: photo required per chore, with the owner able to switch it off; approval as a separate step from done (R8).
- Convention worth improving: most chore apps show "done" the moment a photo is sent. Here, review-enabled work reads "Waiting for review" and is not counted as done.
- Visual choices explicitly excluded from imitation: mascots, streaks, points, leaderboards and reward confetti. Helpers are adult employees, not children earning allowance.

## Layer 7 — Competitor ban list

No competitor screens were studied visually; only store descriptions (R8). The bans below come from the category's known defaults and from `anti-generic.md`.

- Shared palette or surface pattern: pastel gradient cards with soft shadows; mint or purple "family" palettes.
- Shared layout pattern: gamified progress rings and avatar leaderboards.
- Shared copy or imagery: "Make chores fun"; cartoon mascots; stock family photography.
- Project-specific bans: ranking helpers against each other; any score, streak or performance percentage per helper; stock or copied portraits.

## Design consequences

| Finding ID | Type | Finding | Decision it changes | Mechanism that may transfer | Identity that must not transfer |
|---|---|---|---|---|---|
| R3, R4, R5 | decision | The kitchen calendar is the household's existing day-tracker | Direction "Kalendaryo": the date leaf is the signature; numerals carry hierarchy | Huge numeral over small caps label | Any specific printer's border art or layout |
| R10 | constraint | Common "nice" fonts lack ₱ | Encode Sans Condensed + Hanken Grotesk instead of the first picks | — | — |
| R6, R7 | constraint | Budget Android dominates | 48px minimum targets, 16px minimum reading text, no shadows or blur, photos compressed before upload | — | — |
| R8 | decision | Category separates approval from done | "Waiting for review" is its own visible state | Per-chore photo and review switches | Gamification visuals |
| R1 | constraint | Client asked for cream, burgundy, pastel tiles, rounded cards, bottom tabs | These are fixed inputs, not free choices | Palette family, tab structure | Portraits, names, hero photograph, exact layout |
| R9 | constraint | Helpers have rest and privacy rights | No per-helper speed, lateness totals or rankings anywhere | — | — |

## Behaviour and psychology hypotheses

| Evidence IDs | Observed condition | Proposed response | Expected outcome | How it will be checked |
|---|---|---|---|---|
| R2 | The owner repeats the same instructions daily | Recurring chores with a reference photo and written bilin, visible to the helper every day | Fewer verbal reminders per week | Pilot: owner counts reminders in week 0 and week 2 (planned in `TESTING.md` step 13) |
| R6, R7 | Helper is mid-chore on a small budget phone | One primary action per screen, 56px tall, in the lower third | Helper completes a chore with a photo in under one minute without help | Timed walkthrough with a helper on an agreed device. **Not yet run** |
| R8 | "Done" shown while still awaiting review causes disputes | Status always in words; needs-review never drawn as a tick | Owner and helper describe the same status when asked | Ask both during the pilot. **Not yet run** |

## Research stop test

Passed for direction and tokens: the anchor, the type choice and the touch-size floor all changed because of R3–R5, R10 and R6–R7. Not passed for Layer 3: no helper or owner has been interviewed. Treat helper-facing wording and the Filipino/English balance as open until the pilot.
