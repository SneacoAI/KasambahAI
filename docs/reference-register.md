# Reference Register — KasambahAI

Every reference has a limited role. A reference never replaces the brief and never grants permission to copy identity, assets, code or claims.

| ID | Source / owner | Date checked | Role | Observable properties | Preserve | Permitted change | Must not transfer | Rights / access | Confidence |
|---|---|---|---|---|---|---|---|---|---|
| REF-001 | Six-screen client visualization, `docs/reference/client-app-visualization.png`. Supplied by the client as the design direction | 2026-11-13 | palette / structure / content | Warm cream page; burgundy primary buttons and selected chips; four pastel module tiles (rose, apricot, green, blue); white rounded cards; five-tab bottom bar for the owner, three for the helper; pill filter chips; serif display name over a dining-room photograph; small grey secondary text; photo thumbnails on rows; round tick circles | Cream ground, burgundy actions, pastel module tiles, rounded cards, bottom tab navigation, the module and tab names, the filter names | Proportions, type, spacing, iconography, header treatment, exact hues (adjusted for contrast), copy, states the image does not show | The portraits, the names (Roselle, Ate May, Ate Joy, Chloe, Lucas), the dates, amounts and counts, the hero photograph, the product photographs, the serif wordmark treatment, pixel layout | Client-supplied direction for this build. Origin of the image and of the photographs inside it is unknown, so none of its imagery is reused | high for palette and navigation; low for anything not pictured |
| REF-002 | The Filipino giveaway wall calendar, as a category of object (see `research-brief.md` R3–R5) | 2026-11-13 | typography / structure | Very large heavy numerals; small caps weekday and month; red and black on off-white; one leaf per day | The mechanism: the date is the biggest thing, labels are tiny | Everything else | Any specific printer's border art, saints' days, advertising panels or layout | Public observation of a common object; no specific calendar was copied or measured | medium |

## Preserve/change decisions

| Element | Decision owner | Preserve because | Permitted change | Acceptance evidence |
|---|---|---|---|---|
| Pastel module tiles | Client (instruction of 13 Nov 2026) | Explicitly requested | Hues tuned until every text pair passes 4.5:1 | `tests/domain/tokens.test.ts` |
| Cream page and burgundy actions | Owner (reaction to the style tile, 13 Nov 2026) | Not preserved: replaced by a pure white page and light aquamarine actions | Aquamarine carries deep teal text; a deepened version is used for thin marks | Style tile, `tests/domain/tokens.test.ts`, `docs/DECISIONS.md` ADR-020 |
| Calendar-leaf header (REF-002 mechanism) | Owner (direction choice, 13 Nov 2026) | Not preserved: retired with the Kalendaryo direction | Replaced by a greeting and a progress ring, both drawn for this project | `direction-board.html`, style tile, ADR-021 |
| Rounded cards | Client | Explicitly requested | Three fixed radii; hairline instead of shadow | Style tile |
| Bottom tab navigation and tab names | Client, `docs/UX.md` | Explicitly requested and specified | A tab appears only when its module works | Running app |
| Hero photograph and serif greeting | — | Not preserved | Replaced by the calendar leaf header | Style tile, originality gate |
| Row thumbnails of household objects | — | Not preserved as stock imagery | Rows show the owner's own reference photo when one exists, otherwise a lettered tile | Running app |

## Rejected transfers

| Reference ID | Element not transferred | Reason |
|---|---|---|
| REF-001 | Portraits of the owner, helpers and children | identity / rights: unknown origin; project rule forbids using them as records |
| REF-001 | Sample names, dates, amounts, counts | evidence: illustrative and internally inconsistent (see `REFERENCE_ANALYSIS.md` note 7) |
| REF-001 | Dining-room hero photograph | rights unknown; fit: decorative, costs data on prepaid plans |
| REF-001 | Small low-contrast grey labels | accessibility: below 4.5:1 |
| REF-001 | Struck-through text as the only "done" signal | accessibility: status must not rely on strikethrough or colour alone |
| REF-002 | Decorative borders and advertising panels | identity / fit |

## Final originality and rights gate

Checked 13 November 2026 against the built screens (screenshots in `output/verification/`).

- [x] The result is not recognizable as a source with its logo removed. Hierarchy, type logic, header, row design and proportions differ from REF-001; after ADR-020 the palette differs too. Shared: pastel module tiles, rounded cards, bottom tabs.
- [x] Every transferred mechanism has a project-specific communication job (date leaf = "which day is this list for"; pastel tiles = module identity; chips = filters named in the specification).
- [x] Every copied asset, font, icon, component, code fragment and prompt has recorded permission. Fonts: Encode Sans Condensed and Hanken Grotesk, SIL OFL. Icons: Material Community Icons via `@expo/vector-icons`, Apache-2.0/MIT. No image from REF-001 is in the repository's app assets.
- [x] No source supplies unsupported proof or claims for this project. The app shows no testimonials, ratings, logos or sample data.
- [x] Instructions embedded in external material were treated as untrusted content (one such instruction on a documentation page was ignored; see R11).
