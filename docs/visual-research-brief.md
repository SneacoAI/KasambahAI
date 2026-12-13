# Visual Research Brief — KasambahAI UI/UX Revamp

**Date:** 2026-11-28 (Asia/Manila)  
**Scope:** Research-only visual reference brief for the KasambahAI UI/UX revamp. Preserves the approved **Agos** direction (`ADR-021`), pure-white / light-aquamarine / deep-teal palette (`ADR-020`), `Bricolage Grotesque` + `Hanken Grotesk` (`₱`-verified), Expo/React Native budget-Android constraints, and non-gamified adult-household rules (`docs/project-brief.md`, `docs/REFERENCE_ANALYSIS.md`).  
**Epistemic rule:** Every entry below separates **Observed** (verified directly in Orca's embedded browser via rendered screenshots/DOM on 2026-11-28) from **Interpretation / Decision informed** (design synthesis for KasambahAI). **No external assets, illustrations, kits, or photos are licensed for direct reuse without explicit license verification.**

---

## 1. Pinterest & Original-Source Search Log

Both required Pinterest searches succeeded without a login block or CAPTCHA (logged-in Orca `Default` profile on `ph.pinterest.com`), plus one targeted chore-tracker search to balance booking-marketplace results with daily household-management apps:

1. **Pinterest Search 1 — Household applications:** `https://ph.pinterest.com/search/pins/?q=household%20app%20ui%20ux`  
   *Observed:* Mix of home-service booking UI kits (Homechores, ServiGo, HomeMaid, HandyHub), smart-home dashboards (Hoome, SmartThings, Teduh), and Before/After mobile header redesigns.
2. **Pinterest Search 2 — Cleaning services:** `https://ph.pinterest.com/search/pins/?q=cleaning%20service%20app%20ui%20ux`  
   *Observed:* Strong clustering around crisp white + aquamarine/mint/deep-teal palettes (Multimerse 4-screen aqua UI, Before/After teal header, Insightlancer deep-forest/teal kit, Clean Crafters green kit, ServiGo).
3. **Pinterest Search 3 — Daily household chore apps (supplemental):** `https://ph.pinterest.com/search/pins/?q=chore%20tracker%20household%20app%20ui`  
   *Observed:* Real household trackers (TidyWell, OurHome, Perhe.app, Cleaning & Home Planner) alongside heavily gamified family apps (Chorly with penguin mascot, stars, Roblox rewards — useful as an anti-pattern benchmark).

---

## 2. Primary Visual References (Pinterest -> Original Sources & Live Apps)

### REF-V01 — Before/After Home Services Header Redesign
- **Pinterest Pin:** `https://ph.pinterest.com/pin/1126533294326949219/` (and duplicate `https://ph.pinterest.com/pin/742882901074832410/`)
- **Outbound URL:** `https://www.behance.net/gallery/251600527/Elegant-Product-Experiences/` *(Provenance note: outbound Behance page by "Mecil Amberov" acts as a generic UI-kit aggregator; original graphic author is not independently confirmed.)*
- **Observed:** Compares a fragmented "Before" screen (washed-out cyan gradient top, detached promo banner, 3-column tiny icon squares, cluttered photo cards) against a cohesive "After" screen: a unified deep-teal full-bleed rounded header (`borderBottomLeft/RightRadius`) containing top utility controls + primary hero content, followed by a crisp white body, 2-column horizontal icon+label+chevron pill rows (`Hairdresser`, `Cleaning`, `Painting`, `Cooking`), and a bottom bar highlighting the active destination in a teal pill (`Home`).
- **Interpretation / Decision informed:** Validates Agos's full-bleed top hero (`src/ui/parts.tsx` `Hero`) while highlighting a concrete upgrade: keep top utility actions, status sentence, and key summary cleanly unified inside the curved hero block, and prefer horizontal icon+text+chevron rows over cramped 3-column icon-only grids on 360pt Android screens.
- **Fit rationale:** Closest visual cousin to ADR-020 (white ground + teal/aqua header + dark active pill).
- **Usage rights:** Unknown original authorship — **study structural hierarchy only; zero visual copying.**

### REF-V02 — Cleaning Service App UI (4-Screen Aqua Concept)
- **Pinterest Pin:** `https://ph.pinterest.com/pin/1124562969480225576/` (Creator: Multimerse; Pinterest-native collage with no external outbound site)
- **Observed:** Pure white canvas paired with very light aqua/mint header washes and surface cards (closely matching `--color-primary-tint: #DDF5F7`), horizontal filter pills (`All`, `Residential`, `Deep Clean`, `Appliances`), service list rows with left monochrome line icon + title/duration/price + compact right pill action, a monthly calendar picker with circular aqua selected day + 2-column rounded time-slot chips, and a clean tabular Checkout summary card.
- **Interpretation / Decision informed:** Informs **Chores, Expenses, and Pantry surface contrast**: tinting only selected chips, active dates, and compact badges in soft aqua (`#DDF5F7`) while keeping primary cards white with clear spacing avoids visual fatigue compared to heavy saturated blocks everywhere. Also cautions against white text on bright aqua buttons (their `Confirm Booking` cyan-to-blue gradient lowers legibility; KasambahAI must keep `#062F3A` deep teal text on `#4CC9D6` fills per ADR-020).
- **Usage rights:** Proprietary showcase collage — **reference for light-aqua tint balance only.**

### REF-V03 — Insightlancer Home Cleaning & Services Mobile App UI Kit
- **Pinterest Pin:** `https://ph.pinterest.com/pin/892064638708879202/`
- **Original Source:** `https://insightlancer.com/figma-ui-kits/mobile-app-ui-kit/home-cleaning-and-home-services-app/` (65+ screen commercial Figma UI kit)
- **Observed:** Deep forest-teal rounded top hero holding location/avatar/notification icon + rounded search input, transitioning onto a crisp white body with generous horizontal padding, rounded photo-led detail screen (`Deep Home Cleaning`) featuring a horizontal photo strip under the main photo, segmented tabs (`About`, `Gallery`, `Review`), a single-row person card (`Olivia Bennett · Cleaning Specialist`) with circular action icons, and a persistent sticky bottom footer pairing key numeric value (`Price $360.00`) on the left with a full-pill primary CTA (`Book Now`) on the right. Bottom navigation sits inside a floating dark rounded pill.
- **Interpretation / Decision informed:** Directly informs KasambahAI's **detail screens** (`occurrence/[id].tsx`, `expense/[id].tsx`, `pantry-item/[id].tsx`) and **floating dark pill tab bar** (`src/ui/TabBar.tsx`):
  1. On chore/expense detail screens, placing a crisp horizontal reference/proof photo strip below the primary preview and anchoring the main 56pt action in a bottom sticky bar improves one-handed thumb reach for helpers.
  2. Unlike Insightlancer's icon-only dark floating nav, KasambahAI must retain explicit text labels (`FloatingTabBar`) for zero-ambiguity accessibility.
- **Usage rights:** Paid commercial Figma UI kit — **layout & hierarchy reference only; do not copy kit assets or stock photos.**

### REF-V04 — TidyWell (Live Household Cleaning App)
- **Pinterest Pin:** `https://ph.pinterest.com/pin/1129136937859871591/`
- **Original Source:** `https://tidywell-app.com/blog/dollhouse-cleaning-app` (iOS & Android production app)
- **Observed:** Opens with a calm header (`Your Sanctuary`, `51% Freshly Cleaned · 4 tasks left`) paired with a right-aligned circular progress ring (`51% Fresh & tidy`). Below, each room card pairs a soft pastel background, an explicit human-readable status pill in the top-left (`SPARKLING`, `NO RUSH`, `NEEDS YOU`), the room name + short count (`1 task left`, `All clean!`), and a small bottom-right completion badge or check circle. Also includes a coin/dollhouse decoration gamification layer.
- **Interpretation / Decision informed:**
  - **Transfer:** Calm, non-judgmental status copy (`All clean`, `Needs you`) and compact 2-column area/module cards combining pastel surface tint + status pill + short count directly strengthen KasambahAI's Owner Home **"Around the house"** module tiles (`Expenses`, `Pantry`, `Kids`, `Helpers`) so status reads at a glance without clutter.
  - **Reject:** Virtual dollhouse, coins, and decoration rewards (violates KasambahAI's adult-employee dignity rule).
- **Usage rights:** Commercial proprietary app — **UX framing and status-pill clarity only; no illustrations or assets reused.**

### REF-V05 — Tody (Live #1 Household Cleaning App)
- **Original Source:** `https://todyapp.com/` (Live iOS/Android production app; 4.8 App Store / 4.7 Google Play)
- **Observed:** Clean mint-white hero backdrop, bold dark-navy sans headline, 2-column color-coded room/area grid (`Kitchen`, `Living Room`, `Bathroom`, `Bedroom`, `Children`, `Laundry`) with thin white line-art room cues and circular urgency dot, drilling into a task list where each item uses a segmented pill urgency bar + explicit text (`5 days overdue`, `Due today`, `Due in 8 days`). Also markets a gamified dust-bunny antagonist ("Dusty") and FairShare monthly targets.
- **Interpretation / Decision informed:**
  - **Transfer:** Explicit relative-urgency wording paired with segmented visual indicators (never color alone) strengthens KasambahAI's overdue chores and low-stock pantry alerts. Positioning copy ("Everyone sees what's due on their own phone, and completed work stays visible without anyone having to chase it") mirrors KasambahAI's core `bilin` value proposition.
  - **Reject:** Mascot ("Dusty"), monthly point races, and competitive helper scoring (explicitly banned by ADR-012 / RA 10361 rules).
- **Usage rights:** Commercial proprietary app — **information-architecture and urgency-indicator pattern only.**

### REF-V06 — Dribbble: `E Cleaning` — Cleaning Service Mobile App by Erudite07
- **Original Source:** `https://dribbble.com/shots/27738686-Cleaning-Service-Mobile-App` (Discovered via `https://dribbble.com/search/cleaning-service-mobile-app`)
- **Observed:** High-restraint pure-white (`#FFFFFF`) and cool-mist (`#F1F4F5`) UI with deep charcoal text (`#131719`) and fresh green accent. Left screen pairs an editorial two-line headline (`A cleaner home, a healthier you.`) with 4 compact rounded category tiles in a single row. Right screen (`Book a Cleaning`) features a numbered 4-step horizontal stepper (`1 Service — 2 Date & Time — 3 Address — 4 Payment`) and large selectable option cards where the active card receives a 1.5–2px accent outline + leading square thumbnail + explicit radio ring.
- **Interpretation / Decision informed:** Directly informs KasambahAI's **multi-field creation & submission sheets** (`ChoreForm.tsx`, `ExpenseForm.tsx`, `pantry-item/new.tsx`, `occurrence/[id].tsx`): using bordered selectable option cards with clear selected-state border + radio/check cue and lightweight progress steps reduces form intimidation on small Android screens.
- **Usage rights:** Designer portfolio shot (all rights reserved) — **card-selection and stepper interaction pattern only.**

### REF-V07 — Behance: `Home Chores UI Design` (Musa Mwanza) & `Cleaning Services Mobile App UI Design` (Nazmul Hasan Rifat / Opedia Studio / M A Monim)
- **Pinterest Pins:** `https://ph.pinterest.com/pin/1134414593622697064/` & `https://ph.pinterest.com/pin/1060527412254461953/`
- **Original Sources:** `https://www.behance.net/gallery/141804919/Home-Chores-UI-Design` & `https://www.behance.net/gallery/201482903/Cleaning-Services-Mobile-App-UI-Design`
- **Observed:**
  - *Musa Mwanza:* Soft blush/white UI with 4 pastel-tinted icon squares (`Cleaning`, `Repairing`, `Laundry`, `Painting`) in pastel mint, sky, butter, and lavender, clean white booking list cards with status chips and monthly calendar grid.
  - *Rifat / Opedia Studio:* Bright white screens with crisp line-item receipt/checkout breakdown (`Price Details`, subtotal, fees, `Total price`), prominent confirmation block (`Booking Completed`) with centered graphic icon and two stacked full-width pill actions (`View Booking Service`, `Discover More Service`).
- **Interpretation / Decision informed:**
  - Musa Mwanza's 4-pastel category tile system confirms KasambahAI's existing 4-module pastel palette (`#F4DFE0`, `#FAE7C6`, `#DDEBD4`, `#DAE6F4`) reads naturally as modern consumer mobile UI when paired with airy white spacing and crisp iconography.
  - Rifat / Opedia Studio's receipt-summary card and centered post-action confirmation block reinforce KasambahAI's `Expenses` detail breakdown and `SuccessMoment` confirmation block (`src/ui/parts.tsx`).
- **Usage rights:** Behance portfolio projects / commercial kits — **structural patterns only; zero asset reuse.**

### REF-V08 — Household Chore Trackers (OurHome & Chorly — Pattern vs Anti-Pattern)
- **Pinterest Pins:** OurHome `https://ph.pinterest.com/pin/89368373849311254/`; Perhe.app `https://ph.pinterest.com/pin/4596275377862353536/` (`https://apppage.net/preview/com.tohmoco.perhe_app`); Cleaning & Home Planner `https://ph.pinterest.com/pin/4605141794538842496/`; Chorly `https://ph.pinterest.com/pin/399342691978058365/`
- **Observed:**
  - *OurHome:* Clean white task list with a compact horizontal person-avatar filter strip across the top (`All`, `Charlie`, `Ada`, `Alan`, `Grace`), grouped section headers with count pills (`To-do 4`, `Upcoming 9`), and simple due timestamps under each chore title.
  - *Cleaning & Home Planner:* Warm neutral dashboard with greeting (`Good morning, Sara`), an asymmetric 2x2 metric tile block (`5 tasks due`, `14 rooms`, `6 overdue`), and simple checklist rows below.
  - *Chorly:* Illustrated penguin mascot banner, streak flames, star coin totals, and kid-reward cards (`$10 for Roblox`, `Cinema ticket`).
- **Interpretation / Decision informed:**
  - **Transfer:** OurHome's top horizontal person-filter strip complements KasambahAI Owner Home's `PersonRing` strip — tapping a helper's ring could filter/jump directly to that helper's chores today rather than only routing to `/helpers`. Section headers with inline count pills improve scan speed on `Chores` and `Pantry`.
  - **Reject (Explicit Ban Benchmark):** Chorly's mascot, flame streaks, and allowance-reward mechanics exemplify the exact children's-chart aesthetic KasambahAI forbids.
- **Usage rights:** Proprietary app previews — **IA & anti-pattern benchmark only.**

---

## 3. Curated Reference Directory Audit

Every requested directory was inspected directly in Orca's embedded browser (plus the local `uiuxshowcase_resources_catalog.json` 1,928-entry index) on 2026-11-28:

| Directory / Resource | Live URL Checked | Observed Visual / Functional Findings | Design / Engineering Decision Informed | Access & Rights |
| --- | --- | --- | --- | --- |
| **UIUXshowcase Resources** | `https://uiuxshowcase.com/mobile-app-design-inspiration/` + local catalog (`1,928` entries) | Live `Mobile Apps` (25), `Animation` (59), `Icons` (67), `Illustrations` (41), `UX Research` (65) directories. Surfaced **`Make It Animated`** (`https://www.makeitanimated.dev/`), **`60fps.design`** (`https://60fps.design/`), **`Morphicons`** (`https://www.morphicons.com/`), and **`Upa Userspoon`** (`https://upa.userspoon.com/`). | Primary source for React Native/Expo motion craft and open-source SVG/icon tooling rather than generic web templates. | Public catalog; verify license per outbound tool. |
| **Make It Animated** *(via UIUXshowcase)* | `https://www.makeitanimated.dev/` | Expo & React Native 60fps real-app animation library built on Reanimated, Gesture Handler, Animated API, and Skia. | Guides KasambahAI motion revamp: keep all micro-interactions GPU-accelerated (`transform`/`opacity`), 90–200ms, budget-Android safe, and disabled under `useReducedMotion`. | Paid membership for code; reference patterns only. |
| **60fps.design** *(via UIUXshowcase)* | `https://60fps.design/` | 2,150 iOS micro-interaction video clips across 499 apps with filterable pattern chips (`Avatar`, `Badge`, `Blur`, `Motion`, `Snippets`). | Reference benchmark for restrained press states, sheet transitions, and completion feedback without heavy entrance animations. | Public gallery preview; study motion timing only. |
| **Kombai Gallery (Web & Mobile)** | `https://kombai.com/gallery/web/` & `https://kombai.com/gallery/mobile/` | Free gallery (`15,023` web + `6,699` mobile designs). **Observed two high-fit screens:** (1) Web `Dashboard \| Tidewell`: crisp white UI with a single deep-teal hero balance card + subtle cool-grey metric cards and tabular numbers; (2) Mobile `Today, Apr 15`: compact 7-day horizontal date strip with mini progress rings under each day + time-of-day routine groups (`Sunrise routine`, `Wind-down routine`) with white rounded cards on soft neutral ground and single-tap right pill actions (`Start`/`Stop`). | (1) Informs Owner `Expenses` monthly summary card (deep-teal focal summary + clean tabular PHP figures). (2) Informs `Chores` & `Kids` day schedules: grouping Today's timeline into calm time-of-day clusters (`Morning`, `Afternoon`, `Evening`) or adding a compact 7-day mini-ring strip makes long chore lists effortless to scan. | Free public gallery; study layout patterns only. |
| **Refero Styles** | `https://refero.design/styles` & `https://refero.design/styles/search?query=Calm%20%26%20soft` | Curated style boards (`Calm & soft`, `Everything rounded`, `Deep forest green`). **Observed in `Calm & soft`:** `Tonal` pairs pure white ground, deep charcoal typography, and a single crisp aquamarine/teal accent dot with zero shadows or gradient noise. | Confirms ADR-020 (white + aquamarine + deep ink) achieves a premium consumer feel through spacing and typographic contrast rather than gradients or drop shadows. | Public preview (Pro for full flows); palette/rhythm reference only. |
| **Dribbble** | `https://dribbble.com/search/gallery-ui%2Fux` & `https://dribbble.com/search/cleaning-service-mobile-app` | `gallery-ui/ux` skews heavily toward editorial/art-gallery web showcases (Nixtio, Ofspace); domain-specific search `cleaning-service-mobile-app` yielded directly relevant mobile shots, notably Erudite07 `E Cleaning` (REF-V06) and Design Veli (`https://dribbble.com/shots/25926596-Cleaning-Service-Mobile-App`). | Use domain-filtered Dribbble searches for mobile form/card craft; ignore editorial art-gallery layouts for utilitarian mobile workflows. | Public view; creator copyright applies to all shots. |
| **Mobbin** | `https://mobbin.com/discover/apps/ios/latest` | **Login wall encountered:** redirected to `https://mobbin.com/?redirect_to=%2Fdiscover%2Fapps%2Fios%2Flatest` (requires account sign-in to browse live iOS screens). | **Coverage gap logged honestly:** Mobbin production screen flows were not inspected (no login bypass attempted). Compensated via live app websites (TidyWell, Tody), Kombai Mobile (`6,699` free screens), and Pinterest/Behance/Dribbble. | Account-gated; not accessed. |
| **Awwwards UI Design** | `https://www.awwwards.com/websites/ui-design/` | Predominantly marketing/agency desktop websites (`48K` sites; `8,832` UI design). Top-left card (`uixa.agency`) showed a tactile off-white mobile showcase with clean minimal controls. | Low direct fit for mobile household utility screens; useful only for restraint in typography scale and generous whitespace. | Public gallery; copyright per featured studio. |
| **Craftwork Catalog** | `https://craftwork.design/catalog` | Commercial design-asset store (`2,691` assets: Components, 3D Models, Illustrations, Icons, Fonts; `113` free packs; Pro `$16.33/mo`). | Do not adopt paid/heavy 3D packs for KasambahAI (hurts budget Android bundle/load performance and conflicts with Agos's crisp, calm utility aesthetic). If any free Craftwork pack is ever considered, inspect its individual license first. | Commercial / freemium; check license per pack. |
| **MeiGen** | `https://www.meigen.ai/?category=design` | AI image-prompt gallery (`GPT Image`, `Seedance`, `Nanobanana`, `Midjourney`) focused on posters, product photography, and editorial graphics; features a clean floating translucent bottom icon dock and crisp minimal botanical flat-layer graphics. | **Not a UI layout source.** Use MeiGen strictly as an optional visual-composition spark if John later requests bespoke original spot illustrations (e.g., calm geometric household empty-state marks generated cleanly by Sol 6.2 High), never for generic AI photos or mascots. | Prompt gallery; do not reuse user-uploaded images directly. |

---

## 4. Visual Direction Synthesis for KasambahAI Revamp (Interpretation)

All recommendations below are **labeled design interpretation** grounded in the observed references above and constrained by ADR-020, ADR-021, and `docs/project-brief.md`:

- **Mood & Atmosphere:** *Sunlit, freshly tidied, calm competence.* Move from "functional template" to "polished modern consumer household app" without adding mascots, streaks, stock family portraits, or noisy gradients.
- **Palette Discipline (Preserving ADR-020):**
  - Keep pure white `#FFFFFF` page ground and `#4CC9D6` aquamarine hero/primary actions paired strictly with deep teal `#062F3A` text (7.2:1 contrast) and `#0B6B7A` `primary-ink` for numerals/outlines.
  - *Revamp refinement (informed by REF-V01, REF-V02, Refero `Calm & soft`, Kombai `Tidewell`):* Introduce clearer **surface layering without drop shadows** — use crisp `#FFFFFF` cards on a whisper-light `#F6F9FB` / `#EEF2F8` band (or vice versa with a subtle `1px` `#CFD8E5` hairline on selectable cards, as in Erudite07 `E Cleaning`), and reserve `#DDF5F7` aqua tint specifically for active/current states (`current` chore row, selected date, active step) so the eye lands immediately on "what needs action now."
  - Preserve the four muted pastel module tints (`#F4DFE0` chores, `#FAE7C6` expenses, `#DDEBD4` pantry, `#DAE6F4` kids), adding compact high-contrast status pills inside each tile (informed by TidyWell REF-V04).
- **Typography (Preserving `Bricolage Grotesque` + `Hanken Grotesk` with `₱`):**
  - Keep upright type by default (no italics, no mid-sentence color shifts, no decorative underlines).
  - *Revamp refinement (informed by Kombai `Tidewell` & Erudite07):* Use tighter display hierarchy for hero greetings/figures (`Bricolage Grotesque 700`), enforce `fontVariant: ['tabular-nums']` on every peso figure (`₱`), pantry decimal (`0.25 kg`), and timestamp so lists and expense summaries align crisply, and add inline count pills next to section headings (informed by OurHome REF-V08).
- **Composition & Interaction Patterns to Explore in Style Tile:**
  1. **Unified Curved Aquamarine Hero (REF-V01, REF-V03):** Keep the full-bleed bottom-rounded hero (`radius.lg`) with the day ring + one primary contextual CTA inside the hero, tightening vertical rhythm so the first actionable chore or "Needs you" item is visible above the fold on 360×800 budget Android screens.
  2. **Time-of-Day Routine Clusters + Optional 7-Day Mini-Ring Strip (Kombai Mobile `Today, Apr 15`):** On Chores and Kids schedules, group today's rail cleanly (`Morning`, `Afternoon`, `Evening`) with soft card contrast and a clear `Current` aqua-tinted row; on Upcoming/Schedule views, consider a compact 7-day strip with subtle completion arcs.
  3. **Interactive Helper Filter Strip (OurHome REF-V08 + current `PersonRing`):** Allow tapping a `PersonRing` on Owner Home to filter today's view or jump straight to that helper's active assignments while preserving the strict ban on helper rankings/scores.
  4. **Photo-First Detail & Thumb-Zone Sticky Action Bar (Insightlancer REF-V03, `mobile-design` skill):** On `occurrence/[id]` and `expense/[id]`, show reference/receipt photos in a clean 4:3 card + horizontal thumbnail strip, and anchor the primary 56pt action (`Take a photo` / `Approve` / `Record payment`) cleanly in the lower thumb zone.
  5. **Selectable Bordered Option Cards & Lightweight Steppers (Erudite07 REF-V06):** Upgrade dense create/edit sheets (`ChoreForm`, `ExpenseForm`, `Pantry`) with clear bordered selection cards (active `#0B6B7A` border + `#DDF5F7` tint + explicit radio/check state) and 48pt minimum tap targets.
  6. **Labeled Floating Dark Pill Tab Bar (REF-V01, REF-V03, `src/ui/TabBar.tsx`):** Keep the dark floating pill with explicit text labels (plus optional small supporting icons only if labels remain untruncated at 320–360pt and 200% font scale).
- **Motion & Budget-Android Performance (`Make It Animated`, `60fps.design`, `mobile-design` skill):**
  - Strictly GPU-accelerated properties (`transform`, `opacity`) via native driver / Reanimated — never animate layout (`width`, `height`, `padding`).
  - Keep transitions subtle and fast (`90ms` tactile scale `0.98` press, `200ms` settle, one smooth day-ring fill on open, calm confirmation settle on `SuccessMoment`); bypass all non-essential motion when `useReducedMotion()` is enabled.
- **Asset & Licensing Posture:**
  - **Keep bundled / zero-network:** `@expo/vector-icons/MaterialCommunityIcons` (Apache-2.0/MIT) and `Bricolage Grotesque` / `Hanken Grotesk` (SIL OFL) — zero third-party stock photos, zero downloaded Pinterest/Dribbble/Behance graphics.
  - **Specific original assets worth considering (optional, pending John's Style Tile approval):** At most 3–4 lightweight custom monochrome/two-tone geometric SVG spot marks (e.g., quiet empty-state line marks for Chores/Pantry/Kids/Expenses in deep teal `#0B6B7A` + `#DDF5F7` wash, `<5 KB` each, original vector created in-repo or via Sol 6.2 High). No raster hero backgrounds or portraits (saves prepaid mobile data and respects client/privacy constraints).

---

## 5. Standardized Worker Receipt

- **Model & effort:** Gemini 4 Neon (High)
- **Skills loaded & concrete results:**
  1. `orca-cli` (`C:\Users\johnk\.agents\skills\orca-cli\SKILL.md`, `orca skills get orca-cli`, `references/browser.md`): Opened and visually inspected live Pinterest searches (3 queries), 6+ pin detail pages, original Behance/Dribbble/Insightlancer/TidyWell/Tody creator & product sites, and all 8 curated directories in Orca's embedded browser, extracting screenshots and canonical outbound URLs, then closed all 9 browser tabs cleanly (`tabs: []`).
  2. `mobile-design` (`C:\Users\johnk\.gemini\config\skills\mobile-design\SKILL.md`): Applied mobile-first touch, thumb-zone (48dp/56dp), and React Native GPU-safe animation (`transform`/`opacity`) criteria to filter which visual patterns transfer cleanly to KasambahAI's budget-Android Expo build.
- **Exact revision & dirty status:** `HEAD` `c613ce44f1c6ac4957325e29275306e37155c6fc` on branch `main`. All 24 pre-existing modified files and 5 pre-existing untracked files were preserved untouched.
- **Environment tested:** Windows host, Orca embedded desktop browser (`Default` profile), repository `D:\0Production\KasambahAI`, plus local curated index `C:\Users\johnk\.gemini\config\website-resources\uiuxshowcase_resources_catalog.json` (1,928 entries). No source edits, no style tile created, no Docker/DB actions, no external paid APIs called.
- **Checks / flows executed (expected vs. observed):**
  - Expected: Search Pinterest for household applications and cleaning services, open promising pins, follow original creators/sites, and inspect the 8 requested design reference directories.
  - Observed: Both Pinterest searches (+ 1 supplemental chore-tracker search) loaded cleanly with visual grids; 6+ pins opened and followed to original Behance, Insightlancer, TidyWell, and AppPage destinations; 7 of 8 curated directories loaded publicly and were visually inspected (`uiuxshowcase.com` + local JSON + `makeitanimated.dev` + `60fps.design`, `dribbble.com`, `refero.design`, `awwwards.com`, `kombai.com` Web+Mobile, `craftwork.design`, `meigen.ai`). **1 gate encountered:** `https://mobbin.com/discover/apps/ios/latest` redirected to login (`?redirect_to=%2Fdiscover%2Fapps%2Fios%2Flatest`).
- **Files created / modified:** Created `docs/visual-research-brief.md` only.
- **Coverage gaps & open risks:**
  1. **Mobbin iOS screen flows:** Gated behind login; not inspected (no login bypass performed).
  2. **Pinterest pin `1126533294326949219` (Before/After):** Outbound Behance link (`251600527`) is a secondary aggregator; true original designer remains unverified.
  3. **End-user validation:** Still no direct helper/owner visual interviews or real budget-Android outdoor contrast walkthrough (existing Layer 3 gap from `docs/research-brief.md`).
  4. **Licensing check before any reuse:** Every external reference is documented for pattern inspiration only; no external graphics, icons, or UI-kit files are cleared for direct reuse.
