# Project Brief — KasambahAI

Design brief for the mobile app. Product scope lives in `MVP.md`, `UX.md` and `REFERENCE_ANALYSIS.md`; this file records the design decisions and why.

## Workflow status

**Current stage:** build (slice 1A rebuilt in direction "Agos", 14 November 2026)
**Stage state:** slice 1A built and walked through in a browser against the local stack on 13 November 2026. Expenses, pantry, Kids and reminders are not built.
**Last confirmed:** 13 November 2026. The owner of this project gave the direction in writing ("follow the reference's warm cream background, burgundy actions, pastel module tiles, rounded cards and mobile navigation") and asked for work to continue without approval stops.
**Open decisions:** see "Assumptions made without asking" below. The style tile was reviewed and approved by the owner on 13 November 2026 after two palette changes (ADR-020).
**Decision owner / approvers:** the project owner (John), on behalf of the client household.

### Assumptions made without asking

The interview was not run as a conversation: the request said to proceed. These were answered from the repository's specifications instead. Each is easy to reverse.

1. **Scope:** new build, whole product; design the helper's task screen first because it has the hardest conditions.
2. **Reference:** keep the palette family, rounded cards, tiles and tab structure. Do not keep the photographs, portraits, serif greeting or exact layout.
3. **Risk budget:** one big risk (the calendar leaf and oversized numerals), everything else disciplined.
4. **Mode:** light only, as in the reference. No dark theme in Phase 1.
5. **Language:** English interface with the documented Filipino empty state for helpers. Strings are not yet centralised; a Phase 2 language toggle needs that extraction.
6. **Fonts:** free, open-licence only.
7. **Motion:** subtle. Press feedback only; no entrance animation.

---

## What

**In one sentence:** A phone app where a household owner writes down the day's chores once, and each helper sees their own list and proves a chore is done with a photo.
**Platform:** Mobile app, Android first and iOS, built with Expo / React Native. Web build is used for development checks only.
**Stakes:** Client work for one real household.
**Starting point:** Blank slate with a client-supplied visual reference.
**Scope:** Full product (about 30 screens across seven modules). This slice: 16 screens.
**Priority screen:** Helper → My tasks → one chore → send photo.

## Who

**User (leads):** Ate Lorna, 38, live-in helper. Standing in the laundry area with a wet hand, phone in the other, a budget Android with a 6.5-inch screen on prepaid data. She opened the app because she just finished the bathroom and wants it off her list.
**User (second):** Marites, 41, works in an office in Makati. Checks at 12:40 on her lunch break. She wants to know, without messaging anyone, whether the house is on track.
**Where & when:** Helper: on her feet, mid-task, kitchen or yard, sometimes in sun. Owner: seated, short gaps in the day.
**Frequency:** Many times a day for the helper. Two or three glances a day for the owner.
**Mood on arrival:** Helper: get in and out. Owner: mildly anxious, wants reassurance or the one thing that needs her.
**Devices:** Budget Android first (about 88% of Philippine phones run Android); iPhone for some owners.
**Accessibility notes:** One-handed use; bright light; large text settings; no meaning by colour alone; no icon-only controls.
**Supported environment:** browser-only web app (ADR-028) in phone browsers (Android Chrome, iOS Safari) 320–430pt wide, portrait, and desktop browsers; system font scale up to 200%; touch, plus keyboard and screen reader on the web build; reduced-motion setting respected; slow mobile data.

**Personas used:** Field workers leading (worse conditions set the floor), small-business owner flavouring the owner side.
**The trap to avoid:** the "family organiser" look — soft pastel gradients, friendly mascot, gamified rings — and, for the owner, a dashboard she did not ask for.

## Job

**The one action that matters:** Send the photo that completes a chore.
**Content shape:** Short lists of chores (title, time, person, state); one photo; one or two large numbers.
**In-and-out or stay:** In and out.
**Empty state:** Says what will appear here and who makes it appear.
**Error state:** Says what happened, whether anything was saved, and what to do next.

**Quality hypothesis:**
- Observed user condition: the helper is mid-chore with one hand free on a small phone.
- Design response: one 56pt primary action in the lower third of the screen; status always in words.
- Expected outcome: a chore is completed with a photo in under a minute, without asking the owner how.
- How it will be checked: timed walkthrough with a helper on an agreed phone. **Not yet run.**

## Taste calibration

**Mode:** light
**First two seconds should feel:** calm and clear — "I know what today holds."
**Density:** balanced
**Motion:** subtle
**Risk budget:** one big risk + discipline elsewhere

**Restraint mode:** on, narrowly.
**If on, why:** an existing client direction sets a hard boundary on palette, card shape and navigation; and helpers have low tolerance for unfamiliar interaction patterns mid-task.
**Rigid rule being limited:** "three genuinely different directions". All three sit inside the client's palette; they differ in type logic, hierarchy and signature.
**Deliberate decision that remains:** the calendar leaf, oversized numerals, no photographs behind text, no shadows.

**Must NOT look like:**
- A children's reward chart: mascots, stars, streaks, confetti.
- A staff-monitoring tool: rankings, lateness scores, per-helper percentages.
- The reference with the names changed.

---

## Research findings

Full register in `docs/research-brief.md`.

**Reference contract:** `docs/reference-register.md` created; originality gate pending until screens exist.

**World:** bilin, listahan, resibo, palengke; the day is the unit; "good" means nobody needed reminding.
**Artifacts:** the giveaway wall kalendaryo in the kitchen; the tear-off daily pad; the note on the refrigerator.
**People:** owner's words: "daily household reminding". No helper has been interviewed yet.
**Place:** Asia/Manila time, ₱ with two decimals, 0917 123 4567 phone format, Filipino strings run long.
**Business:** one paying household; no marketing surface; private photos and child records.
**Category conventions:** checklist of today, photo proof per chore, approval separate from done, bottom tabs.
**Competitor ban list:** gamification visuals, mascots, stock family photos, helper leaderboards.

---

## Direction

| # | Name | Anchor | Why it fits | Trade-off |
|---|---|---|---|---|
| 1 | Bilin sa Ref | The handwritten instruction note taped to the refrigerator, masking-tape labels on containers | It is literally what the app replaces | Hand-drawn type hurts legibility for amounts and times, and turns cute quickly |
| 2 | **Kalendaryo** | The giveaway wall calendar in every Filipino kitchen: huge numerals, tiny caps labels, one leaf per day | The household already reads its day from this object; huge numerals suit a helper glancing mid-chore; its red sits naturally in the client's burgundy | Loud if overused; needs strict limits on how many big numbers a screen may have |
| 3 | Resibo Pad | The carbon-copy receipt booklet: ruled lines, serial numbers, tabular figures | Strong for expenses and audit history | Cold for Kids and Pantry; drifts toward a ledger look that suits accountants, not helpers |

**Chosen:** 2, Kalendaryo. Chosen under the standing instruction to proceed; open to change at the style tile.

**ANCHOR:** the kitchen wall calendar.

**Anchor conversion:**
- Colours and where they came from: pure white page and light aquamarine actions by owner decision of 13 Nov 2026 (these replace the reference's cream and burgundy); a deep teal for anything thin; four pastel tints from the reference tiles, reused for status; blue-black for text.
- Type logic taken from the anchor: condensed heavy numerals for the one number that matters, small caps for labels, a plain grotesque for sentences.
- Structural logic taken from the anchor: one day at a time; the date leads; notes hang beneath.
- Signature element: the calendar leaf — weekday strip with a perforated edge, huge date numeral, month beneath — beside the day's one big figure.
- Anti-elements: photographs behind text, shadows, gradients, thin serifs, decorative icons in circles.

## Structure

**Primary task:** The helper finds today's chore, reads what is asked, sends a photo, and sees it accepted.

**Information hierarchy (helper, My tasks):** 1. today's date and how many chores are left; 2. the list for today, open work first; 3. Upcoming and Completed behind filter chips; 4. profile and settings.

**Information hierarchy (owner, Home):** 1. today's date and chores done out of due; 2. what needs her (reviews, problems); 3. module shortcuts; 4. recent activity.

**Navigation:** Owner tabs: Home, Chores (Expenses, Pantry and Kids appear as each module is delivered). Helper tabs: My tasks (Pantry and Kids appear later). Helpers and household settings sit behind the owner's profile button. No tab is shown for a module that does not work yet.

**Flows in this slice:**
- Owner: welcome → email → 6-digit code from the email (a backup link in the same email needs a tap on Continue) → name household → Home → Helpers → show QR.
- Helper: `/join` → tap **Scan QR code** and point the camera at the owner's QR (or the phone's own camera opens the QR link, or type the code) → name, optional role and mobile number → join → My tasks. No email, password or code to remember. (In-app scanner added 13 December 2026, ADR-028 addendum.)
- Returning owner: welcome → email → 6-digit code → their own dashboard. A helper stays signed in on their browser; if the session is lost or turned off they see "Access ended on this phone" and ask the owner for a Reconnect QR.
- (Updated 11 December 2026 for ADR-028; the earlier mobile-number-and-SMS-code flows are retired.)
- Chore: owner creates (title, bilin, helper, schedule, time, photo rule, review rule, reference photos) → helper opens → camera or gallery → preview → send → done or waiting for review → owner approves or asks for a redo.

**Section justification (helper, My tasks):**

| Section | User question it answers | Evidence or content it needs | What breaks if removed |
|---|---|---|---|
| Date leaf + count left | "Is this today's list, and how much is left?" | Household-local date; open chores due today | Helper cannot tell a stale list from today's |
| Filter chips Today / Upcoming / Completed | "What about tomorrow? Did my photo go through?" | Own occurrences only | No way to check a sent chore |
| Chore rows | "What do I do next, and by when?" | Title, due time, state in words | The product |
| Limited-access note | "Why can't I see the rest?" | Fixed sentence | Helper assumes the app is broken |

**Section justification (owner, Home):**

| Section | User question it answers | Evidence or content it needs | What breaks if removed |
|---|---|---|---|
| Date leaf + done / due figure | "Is the house on track today?" | `home_summary` | The reason she opened the app |
| Needs you (reviews, problems) | "Is anything waiting on me?" | Counts from the same query | Reviews go stale; helpers look late when they are not |
| Module tiles | "Take me to chores." | Implemented modules only | Slower navigation; reference expectation |
| Recent activity | "What happened since I last looked?" | Audit events she may see | She messages the helper to ask |

**Wireframe (helper, My tasks, 360pt wide):**
```
┌──────────────────────────────────────┐
│ MY TASKS                      (LD) ⚙ │  name initials → profile
│ ┌──────┐  LEFT TODAY                 │
│ │ FRI  │  3                          │  figure 44, burgundy
│ │  13  │  of 5 chores                │
│ │ NOV  │                             │
│ └──────┘                             │
│ [TODAY 3] [UPCOMING] [COMPLETED]     │  48pt chips
│ ┌──────────────────────────────────┐ │
│ │ ▣  Water the plants        TO DO │ │  row ≥ 72pt, whole row tappable
│ │    Due 7:30 PM                   │ │
│ ├──────────────────────────────────┤ │
│ │ ▣  Clean the bathroom  WAITING   │ │
│ │    Sent 8:12 AM         FOR REVIEW│ │
│ └──────────────────────────────────┘ │
│ You see only what is assigned to you.│
├──────────────────────────────────────┤
│              MY TASKS                │  tab bar
└──────────────────────────────────────┘
```

**Wireframe (helper, one chore):**
```
┌──────────────────────────────────────┐
│ ←  Water the plants                  │
│ TO DO · Due today 7:30 PM            │
│ What to do                           │
│ Front garden only. Use the hose.     │
│ Reference photos  [▣][▣]             │
│ ┌──────────────────────────────────┐ │
│ │        (photo preview)           │ │
│ └──────────────────────────────────┘ │
│ Note (optional) [..................] │
│                                      │
│ [   Take a photo   ]  ← primary 56pt │  lower third
│ [ Choose from gallery ]              │
│ Report a problem                     │
└──────────────────────────────────────┘
```

**State table:**

| State | What the user sees | What they can do |
|---|---|---|
| Loading | Row-shaped placeholders in the list area; header already drawn | Wait; nothing is tappable that is not ready |
| Partial | The list, with a quiet "Could not refresh" line if a later fetch failed | Pull to refresh, or Try again |
| Empty | Helper: "Wala pang naka-assign. Makikita mo rito ang mga gawain mo." Owner: "No chores yet" with **Add a chore** | Owner adds; helper waits |
| Validation error | The field's own message under it, in words ("Enter a due time, like 7:30 AM"), focus moved to the first problem | Fix and resubmit; nothing typed is lost |
| System error | Banner: what failed, that nothing was saved, **Try again** | Retry the same action; it cannot double-submit |
| Permission denial | "This is no longer available to you. It may have been removed or reassigned." Camera refused: how to allow it, plus the gallery option | Go back; open settings |
| Offline / slow | "No connection. Nothing was saved." Photo stays in the preview | Retry when online; the photo is not lost while the screen is open |
| Upload progress | "Sending photo…" then "Checking photo…" on the button; button disabled | Wait |
| Upload failure | "The photo did not upload, so the chore is not sent." Status unchanged | **Try again** reuses the same photo and the same command key |
| Success | Standard chore: "Done" with the time. Review chore: "Waiting for review" — never a tick | Go back to the list |
| Stale edit | "Someone changed this just now. Reload to see the latest." | Reload |
| Destructive confirmation | Turning off a helper's access, skipping a chore: plain sentence of what happens, reason field where the rule needs one | Confirm or cancel |
| Undo / recovery | Skipped chore → Restore (owner). Deactivated helper → Restore access (owner). Submissions are never deleted | Owner restores |
| Email link or code expired / used | "This link cannot be used" with how long links last | Request a new sign-in code and type the 6-digit code |
| QR expired / used | "This QR code expired. Ask the owner for a new QR." | Scan a fresh code |
| Camera scan on `/join` | Camera starts only after **Scan QR code**: "Starting the camera…", then "Point the camera at the QR code on the owner's phone." over a still frame. Wrong QR: "This is not a KasambahAI household code…" with the camera still on. Blocked, no camera, busy, stopped unexpectedly or unsupported browser: a plain banner | **Stop camera**; **Try the camera again** where it can help; type the code below |
| Helper access ended | "Access ended on this phone": the owner turned access off or the helper reconnected elsewhere | Scan a household QR code (Reconnect QR) or go back to start |

**Responsive changes:** Single column at every phone width. At 320pt the leaf and the figure stack vertically and chips scroll sideways. With large system text, rows grow taller and badges drop under the title rather than truncating. On the web build wider than 520px the app is centred in a phone-width column.

**Acceptance conditions:**
- A helper can complete a photo chore from the list in four taps after the photo is taken.
- A failed upload never shows the chore as done and can be retried without choosing the photo again.
- Needs-review work is never drawn or counted as done, on either dashboard.
- Every state in the table above is reachable and worded.
- All text passes 4.5:1; every target is at least 48pt.

**Proof and asset inventory:**

| Item | Source / owner | Real or placeholder | Why the design needs it | Failure fallback |
|---|---|---|---|---|
| Reference and completion photos | Taken by the household's own members | Real, private | The proof itself | Lettered tile; "Photo could not load. Try again." |
| Profile pictures | Not in this slice | — | — | Initials on a tint |
| Testimonials, logos, ratings, statistics | None exist | — | Not needed; none shown | — |
| App icon and splash | Generated in-repo (`scripts/make-icons.py`): aquamarine leaf, deep teal letter | Real, original | Store and launcher identity | — |
| Sample data | None is seeded into the app | — | Synthetic names appear only in tests and this brief | — |

**Style tile:** rendered 13 November 2026 at `style-tile.html`. Reviewed by the project owner the same day: palette changed twice (white page, then light aquamarine actions), then approved ("k lets do it"). Checked on 13 November at 1400px and 375px: both fonts load, no horizontal overflow, every button is at least 48px tall (screenshot in `output/verification/style-tile-desktop.png`). Screens were built on the approved tokens.

## Tech

**Stack:** Expo SDK 58, React Native 0.88.1, React 19.3, TypeScript 6, Expo Router. Delivered as a static web export (ADR-028). Supabase (Auth with owner email link/code and server-minted helper QR sessions, Postgres with RLS, private Storage, four Edge Functions).
**Styling:** React Native `StyleSheet` reading `src/theme`, which is generated from `docs/design-tokens.css`.
**Component library:** none. Icons: Material Community Icons through `@expo/vector-icons` (parts-bin gate: MIT/Apache-2.0, bundled as a font, always paired with a text label, removable by swapping `src/ui/Icon.tsx`).
**Runtime / package manager versions:** Node 22.14, npm 10.8; versions pinned in `package.json` and `package-lock.json`.
**Build / type / lint / test / preview commands:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:db`, `npm run tokens`, `npm run web`, `npx expo export --platform web`.
**Authoritative repository / branch:** `D:\0Production\KasambahAI`, `main`.
**Writable and protected paths:** everything in the repository is writable; `docs/reference/` and `output/pdf/` are kept as supplied.
**Fonts:** Encode Sans Condensed (600, 800) and Hanken Grotesk (400, 500, 700), bundled from `@expo-google-fonts`, SIL OFL.
**Hard constraints:** fast on budget phones; online-only saving in Phase 1 with honest unsaved states; private media.

---

## Tokens

`docs/design-tokens.css` is the canonical source. `npm run tokens` generates `src/theme/tokens.ts`; a test fails if they drift.

**Colour**

| Token | Hex | Role | Where it came from |
|---|---|---|---|
| paper | #FFFFFF | Page | Owner decision 13 Nov 2026: pure white, replacing the reference cream |
| surface | #FFFFFF | Cards, sheets | Also white; a hairline (#CFD8E5) sets cards apart |
| ink | #101A2E | Text | Blue-black overprint ink |
| ink-muted | #4E5A6E | Secondary text | Darkened until it passed 4.5:1 on white and on sunken |
| primary | #4CC9D6 | Fills: primary buttons, selected chips, leaf strip | Owner decision 13 Nov 2026: light aquamarine-blue, replacing the reference burgundy. Text on it is deep teal #062F3A (7.2:1), never white |
| primary-ink | #0B6B7A | Numerals, links, outlines, progress bar, selected tab | The same hue deepened so thin marks pass on white (6.2:1) |
| chores / expenses / pantry / kids | #F4DFE0 / #FAE7C6 / #DDEBD4 / #DAE6F4 | Module tiles; reused as status tints | Client reference tiles |

**Type**

| Role | Face | Weight | Size | Line height | Tracking |
|---|---|---|---|---|---|
| Display (numerals, titles) | Encode Sans Condensed | 800 | 72 / 44 / 28 | 1.0–1.15 | −0.01em |
| Body | Hanken Grotesk | 400 / 500 / 700 | 20 / 16 / 14 | 1.25–1.5 | 0 |
| Utility (caps labels) | Encode Sans Condensed | 600 | 12 | 1.2 | +0.06em |

Why these two: of the condensed and grotesque faces tried, they are the ones that contain ₱ (measured, research R10). A font that cannot print the peso sign cannot be the numeral face of an expenses app.

**Scale ratio:** extreme jump for figures; quiet steps for text.
**Largest-to-smallest text ratio:** 6 : 1 (72 to 12).

**Space:** 4pt base — 4, 8, 12, 16, 20, 24, 32, 48.
**Radius:** 8, 14, 20, pill.
**Border / rule weight:** 1pt hairline; 2pt for inputs, outlined buttons and focus.
**Shadow:** none.

**Signature element:** the calendar leaf beside one oversized figure. One per screen, at the top; never repeated down a list.

### Plan attack (anti-generic check, before code)

Swap test: the plan for a different household product — a tenant rent tracker — would keep cream cards and tabs but would lead with an amount and a due month, not a daily leaf and a count of chores; its numerals would be tabular money, its states would be paid/unpaid. Overlap is the client-fixed palette and navigation (under a third of the plan). The parts that are this project's own: the day-leaf header, "left today" as the one figure, state-in-words badges, the photo-first chore screen.

Ban-list check: no hero image, no bento, no gradient, no glass, no shadowed cards, no icons in circles, no stat row, no fade-up motion. The cream-plus-serif cluster is avoided by using no serif at all. Removed before build: a progress ring on Home (a bar says the same with less ink), and module-tile icons larger than their labels.

## Direction change: Agos (13–14 November 2026)

The owner rejected the first build ("lacks emotion, very straight forward, not engaging by design, not up to date") and chose **Agos** from three sketches. Where this section and the Direction, Tokens or wireframe sections above disagree, this section wins; the earlier text is kept as the record of what was tried.

- **Grammar:** structure = one column, generous air; lineage = current consumer apps for daily routines; material = soft tinted surfaces on white, no outlines, no shadows; atmosphere = calm; motion = one filling ring.
- **Signature:** the day ring. It fills when a dashboard opens and carries the count inside it. One per dashboard.
- **Opening:** a greeting by name ("Good evening, Carmen." / "Magandang gabi, Lorna.") and the state of the day in one sentence in the deep accent ("Two of three done.").
- **The day as a flow:** today's chores sit on a rail, morning to night. Filled dot = done, ringed dot = where the day is now, red ring = late. The state is always written out as well.
- **Type:** Bricolage Grotesque 700 for the greeting, headings and figures; Hanken Grotesk for everything else. Labels are 13px bold sentence case. Both faces contain ₱ (checked with fontTools).
- **Shape:** radii 10 / 18 / 28 / pill; buttons and chips are pills; the owner's tabs are one floating dark pill (Home, Chores, Helpers).
- **Removed:** the calendar leaf, condensed capital labels, hairline card borders, lettered chore tiles, the module tiles on Home (the menu already goes there; they return with Expenses, Pantry and Kids).
- **Pushed further, 14 November 2026 (owner: "Push it further"):** the dashboards open with a full-bleed aquamarine block holding the greeting and a 148px ring (white on a darker aqua track); actions on the block are dark pills; a finished day closes the ring into a tick with one burst of the four pastels (skipped under reduced motion); Home shows each helper with a ring of their own; sending or finishing a chore shows a large confirmation block. Display size 36, ring figure 44.
- **Trade-off accepted:** Agos is the least distinctive of the three sketches. The swap test is weaker than before: a habit tracker could wear this. What stays specific is the content: who, by when, photo proof, review, Taglish voice.

Checked 14 November 2026 at 375×812 in the in-app browser on the local stack: welcome, owner Home (with and without late work), Chores (Today rail with late items), Helpers tab, add-chore form, helper My tasks. Typecheck, lint and 66 domain/token tests pass. Not re-walked after the restyle: chore detail with photo sending, review sheets, QR invite, inbox, account (their logic is unchanged; only shared styles changed). Not checked: real devices, 320px, large text.

## Calm pass: grounded shell, one type and icon system (29 November 2026)

John's critique of the pushed Agos look, applied on his direct instruction. Where this section and the Agos section above disagree, this section wins. Research: `output/design-preview/ux-principles-research/ux-principles-brief.md` (Neon, cited). Reusable judgement prompt: `C:/Users/johnk/.agents/prompts/ux-design-judgement.md`. Evidence screenshots: `output/design-preview/ui-pass-2026-11-29/`.

Each line is the decision, then the reason. "Source" means a cited principle in the research brief; everything else is this project's inference.

- **Navigation:** the floating dark pill is gone. A plain bar is fixed to the bottom on the white page with one hairline above it. Every tab has an outlined icon and its word; the selected tab has a pale aquamarine indicator behind the icon and a deep-teal bold label (`src/ui/TabBar.tsx`, `TabBar`). Reason: John said it looked AI-made; Source: Material 3 and Apple HIG bottom bars, Jakob's law as a heuristic.
- **Palette:** mostly light with dark ink for text only. The large aquamarine hero and the dark bar were the competing soft and dark regions; both are removed. Solid aquamarine stays for primary buttons and selected chips. The Helpers tile moved from blush (next to the danger tint) to lavender `#E4DAF8` / `#432B7A` (8.4:1). ADR-020's white page and aquamarine accent are unchanged.
- **Hero:** the hello, the day in one line (28px) and a 92px house illustration sit in one pale aquamarine panel under the household name and inbox/account controls, with a 56px ring and one short sentence ("4 still to do today."). At 360×800 it ends at about 245px instead of about half the screen. The illustration is hidden at 135% text and above.
- **Type:** Hanken Grotesk only (SIL OFL, already installed, has ₱). Bricolage is no longer loaded. Sizes: display 28, figure 36, heading 24, title 18 (aligned digits), body 16, small 14, labels 13 semibold. No new font package was added.
- **Icons and art:** functional icons are MaterialCommunityIcons outline glyphs everywhere (filled `alert`, `check-bold`, `package-variant-closed`, `cloud-alert`, `send`, `cart-plus`, `calendar-plus`, `debug-step-over` replaced). The approved household objects from the asset-led tile (house, towels and spray, receipt and coin pouch, bayong, schoolbooks, teacup) are redrawn in `src/ui/illustrations.tsx` and used only as decoration: the hero, the four Home module tiles and the Home "nothing needs you" line. They are hidden from screen readers. Chore rows, photo proof, expense lists and Kids medicine stay art-free.
- **Pantry rows:** name with its status badge at the top right; category with the right-aligned amount below it (`StockRow`). Status keeps its word, colour and icon: Out of stock uses `alert-outline` in red, Low stock `arrow-down-circle-outline` in amber; In stock shows no badge. Wrapping follows the room available, not the text size: a long name wraps beside its status, and once the name would be squeezed under about 96pt (a narrow phone, large text, browser zoom) the status or the amount moves under it, still at the right edge.
- **Buttons:** soft rectangles, not capsules: radius 18 for full-size buttons and 10 for compact ones. Capsules remain only for filter chips, status badges and the tab indicator. Header utility actions ("Add chore", "Add", "Add child") use the new `tint` variant: a 16% aquamarine wash, a deep-teal edge at 70% and deep-teal text (5.5:1; 5.0:1 pressed). The edge is 3.3:1 on white (it was 40%, about 1.9:1), so the outline holds in daylight; the label still identifies the control.
- **Dates:** the one-time date choice in the chore form and Kids planning is a row of equal 56×72 tiles (weekday or Today/Tmrw, day number, month) with one 8px gap, scrolling sideways (`DateTiles` in `src/ui/forms.tsx`). Day-grouped lists (Chores Upcoming, helper Upcoming, both Kids schedules) use one rhythm, 8px inside a day and 16px between days, with headings such as "Tomorrow · Mon, Nov 30". The Chores filter row is unchanged.
- **Motion:** ring fill 320ms (was 900ms), confirmation 240ms (was 500ms), press feedback unchanged; the pastel burst on a finished day is removed. Reduced motion still jumps to the end state.

Follow-up fixes after the design critique and independent review (29 November 2026). Checked only in a synthetic web preview at 180, 320 and 360 CSS px, with large text simulated on the web; not on a device.

- **Tab bar at large text:** tabs share the width equally. When a word no longer fits its share (large system text, browser zoom), that tab takes the room it needs and the bar scrolls sideways; labels are never cut off and the selected tab is scrolled into view. Only while tabs sit off an end, a small muted arrow in its own column (with a hairline) marks that end, beside the tabs rather than over them, and the next tab peeks in; a tap on the arrow scrolls that way. The bar tells screen readers it scrolls. With every tab in view there is no arrow, and the five owner tabs (four helper tabs) are equal as before. Tab side padding grows a little with text size so neighbouring words keep a gap.
- **Home tiles:** one layout for all four: the illustration top right, then the label, an optional detail line, and the status pill at the bottom. The tile's basis is 120 times the text size (up to 2×), so a pair stacks into one column before a word would break: under browser zoom, or from about 1.3× text on a 360pt phone.
- **Full-width link rows (`LinkRow`):** below 260pt at the person's text size, the icon and arrow move to their own line above the words, so the words wrap between words.
- **Date tiles:** the row runs to the screen edges; every tile has one width that grows with text size; a chosen or focused tile scrolls fully into view.
- **Headings:** large text inside a button, tile or radio (date numbers, Pantry amounts, tile labels, expense amounts) no longer announces as a heading.
- **Reduced motion:** read before anything animates (at once on the web; once at launch on a phone, treated as reduced until known). It also skips the screen fade, the sheet fade and the private-photo fade.
- **Icons and digits:** `cash-clock`, `cash-check` and `image-broken-variant` are now `receipt-text-clock-outline`, `receipt-text-check-outline` and `image-off-outline`. Times and ₱ amounts in chore lines, link rows and Home tiles use aligned digits.
- **Wording:** in "due …" lines only Today, Tomorrow and Yesterday are lower case; dates keep their capitals ("due Tue, Dec 1").

Not changed: routes, data, API, permissions, business rules, the Chores filter row and the 520px content width.

## Brand mark: Katuwang Seal (30 November 2026)

John approved logo Concept C; the production kit is in `assets/branding/` (ADR-026). Decision, then reason:

- **Where it appears:** launcher icon, Android adaptive foreground, native splash and web favicon (all from `assets/branding/app-icons/`); the Welcome screen's horizontal lockup; the seal on the start loader. Nowhere on signed-in screens. Reason: John asked for the smallest coherent use; the bottom bar, hero and household name already orient people inside the app, so a logo there would only be chrome.
- **How it is drawn:** `BrandLockup` and `BrandSeal` in `src/ui/brand.tsx` copy the kit's SVG paths and read the palette tokens (`primary`, `primaryInk`, `ink`). The wordmark is outlined Hanken Grotesk, so it never waits for fonts. The lockup is cropped to the drawn mark so its left edge sits on the 20px text column, is 28px tall (about 190 wide) and shrinks to fit a narrower column. Static, no animation.
- **Web:** `theme-color` is white to match the page and status bar, not the kit's aquamarine suggestion; description added. The kit's full web pack (`apple-touch-icon`, manifest) is not wired, because `web.output` is `single` and that needs a custom `public/index.html`; left for a later web release.
- **Unslop polish (light mode):** the rendered screens and UI code were audited against the Unslop signs. Found and fixed: the lockup's built-in canvas margin pushed the seal 6px off the text column; the lockup had a fixed width that would overflow at 200% zoom; the helper's done title "Tapos na. Salamat!" now ends calmly like every other Taglish title. Kept on purpose (approved Calm pass): bold display headings, filter-chip and badge capsules, the Welcome greeting, the 30px tab indicator and the 17px rail-dot offset (exact centring values).

## Katuwang Daylight (30 November 2026)

John reopened the Calm pass: it read as empty and dull, wasted space, had an unattractive Welcome and too few assets. Direction and sources: `output/design-preview/visual-research-v2/research-brief.md`. Decision: ADR-027.

- **Structure colour:** canvas `#F5F8FA`, white cards with a `#DCE5EC` hairline, sunken `#EAF0F4` for inputs and skeletons, control edge `#64748B` (4.8:1) for fields and option cards.
- **Focal colour:** one deep-teal hero (`#0B6B7A`, white text 6.2:1, pale aqua hello 5.3:1, aqua arc 3.1:1 with the count written inside). Primary buttons stay aqua with deep-teal text.
- **Owner Home exception (30 November 2026, ADR-027 amendment):** household name in the 24px heading over the date; the hero is a light aqua card with ink headline, teal hello and ring, the whole house drawing, and a white progress inset. Helper Tasks keeps the deep-teal hero.
- **Module colours:** chores `#CFF1F4`/`#074954`, expenses `#FDE4A8`/`#633402`, pantry `#CFEBC4`/`#1B4D1A`, kids `#CFE3FC`/`#153D70`, helpers `#E0D6FA`/`#3B2273`. Status tints (danger, waiting, success, info) are separate hues and always paired with words.
- **Type:** Hanken Grotesk only; display and figures in 800 ExtraBold at 30/36px, headings 700.
- **Illustration:** John chose Neon's Tahanan Cutout pack (`src/ui/household-illustrations.neon-compare.tsx`, sources `assets/household-ui-neon-compare/`) over Sol's baseline pack; A01–A29 are placed by purpose through `src/ui/art.tsx`. Welcome uses Neon's people-free A01 (Sunlit Doorway & Entryway Nook), at most about 28% of the screen height; cropped corner art on the expenses month card and child card; Home module tiles show the whole drawing in its own space, a row above the words on phones and a column to their right from about 480pt (owner Home hero: see the exception above); art steps aside at 135% text and on narrow or zoomed layouts (under about 300pt of width at the person's text size; side-by-side art under 260pt). Hero art sits top-right beside the hello, so status text below never crosses it. Art-free: Medicine, photo proof, receipt review, confirmation sheets. Portrait avatars unused; people are tinted monograms.
- **Density:** Home attention is one grouped card with one line per row; Expenses' two follow-up rows became a two-up pair; Kids notes carry privacy badges inline; empty states are compact cards with art.
- **Motion:** `src/ui/motion.tsx` (Reanimated) for press scale 97.5% (90ms in, critically damped spring out), one first-mount settle capped at four 35ms steps (10px rise, opacity 85% to 100%, never starting invisible), week bars growing from a third of their height, and a success mark that springs from 85% scale. Progress rings still ease on the JS thread (`useEased` in `src/ui/parts.tsx`). The Katuwang Seal is never animated. Reduced motion shows end states. No looping, no video.
- **Unchanged from the Calm pass:** docked labelled tab bar, outline icon family, sideways Chores filters, pantry status at the row's top right with right-aligned quantity, 48/56 tap floors, 520 max width.

## Verification of the remaining modules (14 November 2026)

Built on the approved Agos look without new design decisions: Expenses, Pantry and shopping, Kids, Home module tiles, inbox links.

| Area | Result | Evidence | Gap |
|---|---|---|---|
| Build | pass | `npm run typecheck`, `npm run lint`, `npx expo export --platform web` clean | Not run on a device |
| Rules | pass | 78 domain tests (money in centavos, quantities in thousandths, greeting, recurrence, tokens) | |
| Server | pass locally | 88 database tests across five files: isolation between two households, own-claim privacy, revision conflicts, exact totals, one-time settlement, stock that cannot go negative or restock twice, concurrent adjustments, child-record sharing and revocation, acknowledgment not dose, plan edits not rewriting the past, deduplicated reminders | No hosted project |
| Screens, owner | pass by content | In the in-app browser with the demo household: Home (four live module tiles, five tabs), Expenses (month total, weekly chart readout, review and unpaid callouts, list), Pantry (stock states, low filter count), Kids (profile, four-day schedule). No console errors | The browser pane was hidden during this pass, so these were checked by rendered text and structure, not by screenshot |
| Screens, helper | pass by content | Helper "Lorna" saw only her own claim, the one shared pantry item, her own Kids task and the one shared meal note; opening `/kids` sent her back to her tasks | Same: text, not screenshot |
| Forms and sheets | pass for the paths clicked (15 Nov 2026, visible browser, 375px, screenshots) | Expense: open, approve, payment sheet with its "choose how it was paid" check, record as paid, paid state. Pantry: item screen, quantity sheet with the "cannot raise" check, save (0.5 to 0.25 kg), shopping list, bought-and-restock (0.25 to 5.25 kg, one restock row in the database). Kids: Medicine tab, note editor, share with one helper, event screen, acknowledge reminder. Rendered without errors: expense form, pantry item form, plan form, inbox (which showed overdue reminders written by the scheduled job) | Not clicked: sending a claim with a receipt photo, send back/decline/void, archive item, mark-bought-only, add child, plan a new activity, reopen. Three fixes came out of this pass: a cut-off "Expenses" tab label, the payment-method error shown in the wrong place, and "Hidden" renamed "Not shared" |
| Chart | checked against the dataviz rules | One series, no legend; bars share a zero baseline; deep accent 6:1 on white; every bar is a labelled control and the selected week is written out | No screenshot review |

## Verification

Filled after the build. See the table at the end of this file.

| Area | Result | Evidence | Fix or waiver |
|---|---|---|---|
| Build and browser | pass | `npm run typecheck`, `npm run lint`, `npx expo export --platform web` all clean on 13 Nov 2026. App run in the in-app browser at 375x812 on two origins (owner and helper). Only console errors seen were the deliberate ones: 403 for a wrong code, 503 while the photo-check service was stopped | Not run on a real Android or iOS device, or in Expo Go |
| Layout and content | pass at 375px | Screens checked by screenshot: welcome, join confirm, owner Home, QR invite, chore form, Chores list, chore detail (both roles), redo sheet, Helpers, turn-off sheet. No overflow seen | 320px, large system text and widths over 520px not checked. Helper has no tab bar yet: with one working module a one-tab bar was left out |
| Accessibility | partial | Token contrast tests pass (66 tests). Controls expose role and name in the accessibility tree; chips were missing names and were fixed. Errors use the `alert` role | No screen-reader pass (TalkBack/VoiceOver), no keyboard-only pass. On a failed chore-form save the first problem is repeated beside the button, but focus is not moved to the field |
| States and behaviour | pass for the states exercised | Seen working: loading rows, empty lists (owner, helper), field validation (phone, code, chore, redo reason), wrong code, invalid household code, upload failure with photo kept and chore unchanged (photo-check service stopped), retry success, waiting for review, redo requested, done, permission redirect for a helper opening owner screens, access turned off and restored, QR used | Not exercised in the browser: expired/cancelled QR screen, camera scanning and camera/gallery permission refusal (need a device), offline banner, stale-version conflict, skip/restore/reassign/report-a-problem sheets, inbox, account edit |
| Design integrity | pass | One calendar leaf per dashboard; one oversized figure; status always a word; no shadows, gradients or hero image. Components read the generated tokens only | |
| Truth and assets | pass | No testimonials, ratings, logos or seeded sample data. Local sign-in is labelled on screen as a test stack that sends no text. Test photos were generated shapes | |
| Components and security | pass locally | 47 database authorization and transaction tests pass (13 Nov 2026, after a clean restart). In the browser a helper was redirected from `/helpers` and `/chore/new`; the server refuses those calls regardless. Photos are shown through short-lived signed links from the private bucket | No hosted project, so nothing is verified against production auth, storage or rate limits |
| Performance and media | not measured | Web entry bundle is 1.1 MB uncompressed. Photos are re-encoded to at most 1600px JPEG before upload | No timing on a low-end Android phone or on mobile data |
| Visual regression | not applicable | No baseline exists yet; first screenshots are in `output/verification/` | |

---

## Log

| Date | What I showed | What they said | What I changed | Just here / always? |
|---|---|---|---|---|
| 2026-11-13 | Nothing yet (request to build) | "Follow the reference's warm cream background, burgundy actions, pastel module tiles, rounded cards and mobile navigation." | Treated as fixed inputs, not free choices | Here |
| 2026-11-13 | Style tile v1 (cream, burgundy) | "i want it to be blue side and the background pure white" | Page and cards set to #FFFFFF, action colour to blue #1648B0, neutrals cooled; token renamed burgundy → primary | Here (first mention of white/blue; not yet a standing preference) |
| 2026-11-13 | Style tile v2 (deep blue) | "light blue aquamarine ish is it possible but still visible" | Action fill set to #4CC9D6 with deep teal text; added primary-ink #0B6B7A for numerals, links and lines so they stay readable | Here |
| 2026-11-14 | Agos pushed further (colour hero, bigger ring, celebration, people rings) | "approve further design updates will be done next time. complete the functionality" | Design frozen for now; built Expenses, Pantry and shopping, Kids, integrated Home and reminders on the approved look | Here (positive: approved the pushed Agos look. The question about saving "prefers bold colour and visible feedback" as a standing preference was not answered, so nothing was promoted to the taste profile) |
| 2026-11-14 | Agos v1 built (white page, plain ring, timeline) | "Push it further" | Amplitude raised inside the same direction: full-bleed aquamarine block with the greeting and a larger ring (148px, 44px figure), dark pill actions on it, a tick and one pastel burst when the day is finished, a ring per helper on Home, and a large confirmation block after a chore is sent or done | Here (second time the owner asked for more presence: with "lacks emotion" this is now a pattern; ask before promoting "prefers bold colour and visible feedback over restraint" to the taste profile) |
| 2026-11-13 | Three direction sketches (`direction-board.html`): Tahanan (warm, illustrated), Karatula (loud signboard), Agos (calm, airy) | Chose "C · Agos" over the recommended Tahanan | Rebuilt tokens, shared parts and dashboards in Agos: greeting by name with a one-sentence day summary, animated progress ring, day timeline on a rail, borderless tinted cards, pill buttons, floating menu. Calendar leaf retired | Here (positive: calm, airy and current beats warm-illustrated and loud; wants the app to feel like a modern consumer app) |
| 2026-11-13 | Built slice 1A screens (Home, chores, helper tasks) | "it lacks emotion, very straight forward, not engaging by design, not up to date application." | Direction reopened. The build was the Kalendaryo idea at half strength: white cards, hairlines, initials, no imagery, no motion, no greeting. Three new directions sketched in `direction-board.html` (Tahanan, Karatula, Agos) for the owner to pick | Here (first statement that plain and utilitarian is not wanted; candidate preference: warmth and visible personality) |
| 2026-11-13 | Style tile v3 (light aquamarine on white) | "k lets do it" | Approved; screens built on these tokens | Here (positive: accepted the paired light fill and deep text) |
| 2026-11-13 | — | "Use synthetic names and assets. Do not copy the reference's portraits." | No reference imagery in the app; initials and lettered tiles | Here |
| 2026-11-13 | — | "Do not stop with static screens or placeholder buttons." | Tabs appear only for working modules | Here (candidate preference: one more mention makes it a rule) |
| 2026-11-13 | — | "Continue without repeatedly requesting approval for routine local work." | Decision gates recorded as assumptions instead of questions | Here (candidate preference) |
| 2026-11-30 | Logo concepts, then the production kit | Approved "Concept C (Katuwang Seal)"; "integrate the logo first, then run unslop" | Kit wired into icon, splash, favicon, Welcome lockup and start loader; light Unslop polish | Here |

## Retro

To be run after the first review of the style tile and the running slice.
