# KasambahAI — Production Logo Kit (`Concept C · Katuwang Seal`)

Production brand-mark kit for **KasambahAI** (Phase 7 of the `logo-design` workflow), built strictly from John's approved **Concept C (`Katuwang Seal`)** geometry and the frozen **Agos Calm Pass** design tokens (`docs/design-tokens.css`, ADR-020 / ADR-025).

**Easiest visual preview:** Open [`kit-preview.png`](./kit-preview.png) (instant visual overview of all color, monochrome, reversed, lockup, app-icon, and 16px variants) or [`kit-preview.html`](./kit-preview.html) in any browser (interactive scale ladder, pixel grids, backgrounds, and shelf comparison).

---

## 1. The Mark & Variants

- **Idea:** A soft-cornered architectural tile (`r = 44` on a 256 grid, echoing Agos's soft-rectangle UI) split edge-to-edge by a 30° pitched eaves groove and an open semicircular doorway — expressing *kasambahay* / *katuwang* (owner and helper as two grounded pillars framing one calm household under one roof).
- **Wordmark:** Always spelled and cased **`KasambahAI`** — set in upright **Hanken Grotesk** (`Kasambah` Bold 700, `AI` Medium 500, custom optical kerning) and converted to pure SVG `<path>` outlines (zero live `<text>`, zero filters, zero embedded rasters).
- **Available cuts:**
  - **Primary color (`*-color`):** Two-tone seal (`#4CC9D6` aquamarine roof canopy + `#0B6B7A` deep-teal lower home body) with unified `#101A2E` ink wordmark on white (`#FFFFFF`).
  - **One-color deep teal (`*-deep-teal`):** Entire mark/lockup in `#0B6B7A` (6.2:1 on white) for quiet headers, QR cards, and single-ink UI chrome.
  - **One-color black (`*-black`):** Pure `#000000` for monochrome print, stamps, and high-contrast documents.
  - **Reversed white (`*-white`):** Pure `#FFFFFF` for `#062F3A` or `#101A2E` dark grounds — **optically thinned (~3%)** with widened roof groove (`33` vs `30`) and doorway (`53` vs `50`) to counter white-on-dark irradiation bloom.
  - **On-aquamarine (`*-on-aqua` / `kasambahai-app-icon.svg`):** Deep teal `#062F3A` (`--color-on-primary`, 7.2:1 contrast) on `#4CC9D6` aquamarine fills. Never place white marks on light aquamarine `#4CC9D6`.
  - **Small-size / 16–24px cut (`*-small-*` / `kasambahai-favicon.svg`):** Tighter canvas fill (`224×224` on 256) with widened 38-unit eaves groove and 58-unit doorway arch so pixels stay sharp at 16×16 and 24×24.

---

## 2. File Inventory

| Folder / File | Contents & Intended Use |
| --- | --- |
| `kit-preview.png` / `kit-preview.html` | Visual overview board (PNG) and interactive browser stress-test sheet (HTML). |
| `svg/kasambahai-symbol-*.svg` | 256×256 editable vector symbols: `color`, `deep-teal`, `black`, `white` (thinned), `on-aqua`. |
| `svg/kasambahai-symbol-small-*.svg` | 256×256 dedicated 16–24px small-size cuts: `color`, `deep-teal`, `black`, `white`, `on-aqua`. |
| `svg/kasambahai-lockup-horizontal-*.svg` | 980×256 horizontal lockups (`color`, `deep-teal`, `black`, `white`); symbol optically scaled to `0.64×`. |
| `svg/kasambahai-lockup-stacked-*.svg` | 512×360 stacked lockups (`color`, `deep-teal`, `black`, `white`). |
| `svg/kasambahai-wordmark-*.svg` | 812×256 standalone outlined `KasambahAI` wordmarks (`ink`, `deep-teal`, `black`, `white`). |
| `svg/kasambahai-app-icon.svg`, `svg/kasambahai-app-icon-square.svg`, `svg/kasambahai-favicon.svg` | 256×256 vector launcher & favicon masters (`#4CC9D6` tile + `#062F3A` seal). |
| `png/` | Transparent high-resolution PNGs: symbols (`512×512`, `1024×1024`), horizontal lockups (`1200×314`), stacked lockups (`1024×720`), wordmark (`1024×323`). |
| `app-icons/` | Expo/iOS/Android ready PNG candidates (`icon-1024.png` opaque, `android-icon-foreground-1024.png` transparent 62% safe-zone, `splash-icon-512.png` transparent 2-tone, `favicon-96.png`, plus `16`/`24`/`32` pixel checks). |
| `web-icons/` | Complete web/PWA pack exported via `export_variants.py --web-icons`: `favicon.ico` (16/32/48), `favicon.svg`, `favicon-16/32/48.png`, `apple-touch-icon.png` (180×180), `icon-192.png`, `icon-512.png`, `maskable-512.png`, `site.webmanifest`, `head-snippet.html`. |

---

## 3. Canonical Colour Tokens (ADR-020 / `docs/design-tokens.css`)

Zero new tokens were invented. All kit colours map 1:1 to `docs/design-tokens.css`:

| Token | Name | HEX | RGB | CMYK (approx.) | Pantone (approx.) | Role in Logo Kit |
| --- | --- | --- | --- | --- | --- | --- |
| `--color-primary` | Aquamarine | `#4CC9D6` | `76, 201, 214` | `64, 0, 12, 0` | `319 C` | Canopy fill in colour mark; app-icon / favicon tile background |
| `--color-primary-ink` | Deep Teal | `#0B6B7A` | `11, 107, 122` | `91, 25, 36, 15` | `3155 C` | Lower home body in colour mark; one-colour brand mono (6.2:1 on white) |
| `--color-on-primary` | Deepest Teal | `#062F3A` | `6, 47, 58` | `95, 55, 45, 55` | `309 C` | Mark fill on `#4CC9D6` tiles (7.2:1); approved dark reversed background |
| `--color-ink` | Blue-Black Ink | `#101A2E` | `16, 26, 46` | `90, 78, 45, 65` | `533 C` | Outlined `KasambahAI` wordmark in colour lockups (17.5:1 on white) |
| `--color-paper` | Pure White | `#FFFFFF` | `255, 255, 255` | `0, 0, 0, 0` | — | Default page ground; reversed white mark on dark surfaces |

*Print note: CMYK and Pantone values are digital approximations — proof against a physical swatch book before commercial printing.*

**Approved background pairings:**
- **White `#FFFFFF` / Pale Aqua `#DDF5F7`:** Full-colour (`*-color`), one-colour deep teal (`*-deep-teal`), or black (`*-black`).
- **Aquamarine `#4CC9D6`:** Deepest teal (`*-on-aqua` `#062F3A`) only — **never white** (white fails contrast on light aquamarine).
- **Dark `#062F3A` or `#101A2E`:** Optically thinned reversed white (`*-white`) only.

---

## 4. Clear Space, Minimum Sizes & Usage Rules

- **Clear space:** Maintain a clear zone of **1 × `d`** on all four sides, where **`d` = the width of the arched doorway** (50 units on the 256 symbol grid; equal to ~20% of symbol width, or ~½ cap height of `K` in lockups). Never use a fixed pixel margin that fails to scale.
- **Minimum sizes:**

| Variant | Minimum Screen Size | Minimum Print Size | Notes |
| --- | --- | --- | --- |
| Symbol (standard) | `28 px` | `8 mm` | Use `kasambahai-symbol-*.svg` |
| Symbol (16–24px cut) | `16 px` | `6 mm` | Use `kasambahai-symbol-small-*.svg` or `kasambahai-favicon.svg` |
| Horizontal lockup | `112 px` wide | `28 mm` wide | Keeps `KasambahAI` crisp on budget Android screens |
| Stacked lockup | `80 px` wide | `20 mm` wide | Ideal for welcome hero, splash alternatives, or QR invite header |

- **Do:** Use the exact provided SVGs/PNGs; keep upright alignment; respect clear space; use `*-small-*` below 28px and `*-white` on dark surfaces.
- **Don't:** Stretch, skew, or rotate the seal; add drop shadows, outer strokes, glows, or gradients; place white marks on `#4CC9D6`; retype `KasambahAI` in a substitute font or alter its casing (`KasambahAI` only); mix unapproved colours into the seal.

---

## 5. Integration Handover Notes (for Claude Opus 5.5 High)

This kit intentionally leaves app source code, `app.json`, `assets/images/`, `docs/design-tokens.css`, and `scripts/make-icons.py` untouched. When integrating into Expo and running post-build Unslop Polish:

1. **Expo launcher & splash targets (`app.json`):**
   - `assets/images/icon.png` ← `assets/branding/app-icons/icon-1024.png` (`1024×1024`, opaque `#4CC9D6` + `#062F3A`)
   - `assets/images/android-icon-foreground.png` ← `assets/branding/app-icons/android-icon-foreground-1024.png` (`1024×1024`, transparent, `#062F3A` inside 62% adaptive safe zone; pairs with existing `app.json` `"backgroundColor": "#4CC9D6"`)
   - `assets/images/splash-icon.png` ← `assets/branding/app-icons/splash-icon-512.png` (`512×512`, transparent 2-tone seal on existing `"backgroundColor": "#FFFFFF"`)
   - `assets/images/favicon.png` ← `assets/branding/app-icons/favicon-96.png` (or wire `assets/branding/web-icons/favicon.ico` + `favicon.svg` for web export)
2. **In-app brand mark:** Render `kasambahai-lockup-horizontal-color.svg` (or `kasambahai-symbol-color.svg`) via `react-native-svg` on Welcome / QR Invite screens using the exact paths from `svg/` (zero font loading dependency for the logo mark). Keep `src/ui/illustrations.tsx` decorative art distinct from the brand mark.

---

## 6. Attribution, Licensing & Trademark Honesty

- **Original artwork:** Every vector path in `assets/branding/` is original geometry created from scratch for KasambahAI (Concept C — Katuwang Seal). **Zero logos or assets from the `logo-design` reference library or prior visual-research websites were copied, traced, or adapted.**
- **Reference library notice (`TRADEMARKS.md`):** The bundled `logo-design` reference library (`1,432` third-party SVGs) was consulted strictly as study-only material for category conventions and collision screening; all library marks remain trademarks of their respective owners and are excluded from this kit.
- **Typeface licence:** Outlined wordmark letterforms (`KasambahAI`) were generated from the project's bundled **Hanken Grotesk** font (`node_modules/@expo-google-fonts/hanken-grotesk`, Copyright The Hanken Grotesk Project Authors), licensed under the **SIL Open Font License 1.1 (OFL)**, which permits commercial use and embedding/outlining in brand logos.
- **Trademark clearance:** Automated library screening cannot provide legal trademark clearance. Perform a formal trademark registry search (e.g., IPOPHL / relevant jurisdictions) and reverse-image search before public store release.
