# Mark II brief: polish + the Omega theme

You are building Mark II of **1KA First Look / 1KA na prvi pogled** (repo `gce-arch/1ka-first-look`, live on GitHub Pages). Mark I is merged on `main`. Read `README.md`, `app.js`, `style.css`, `data/` and `docs/` (read-only: `mark1_spec.md`, `content_cards.md`, `design_brief.md`) first.

## 0. Rules for you
- One new branch, one pull request into `main`. **Do not merge.** Do not edit `docs/`.
- Hard rules stay: plain HTML, CSS, JS, no build step, no `innerHTML`, `eval`, `new Function`, `localStorage`, `sessionStorage`, cookies, analytics, or any request to another server (fonts, icons and images are self-hosted; inline SVG is built with `createElementNS`). No real 1KA, 1KA Panel, CDI, FDV or University logos; no screenshots of 1KA.
- Never invent 1KA facts. Use only names and values given in this brief. Anything marked ⚑ is a wording Gregor still checks: use it as written and list it in the PR.
- **Midnight theme (EN "Midnight", SL "Polnoč") = Mark I look, untouched**, except the polish items in section A. Keep all Omega CSS in a new `omega.css`, every rule scoped under `html[data-theme="omega"]`. Omega JS goes in a new `omega.js`; `app.js` talks to it only through a `themechange` event on `document`.
- Answers and all toggle states (layout, device, lines, settings level) survive a language switch and a theme switch.
- PR description: what and why in plain sentences; **"Strings I wrote"** table (key, EN, SL) with every new or changed string; **"Choices I made"**; per-test **PASS/FAIL** for every test in section C, with how you checked it; a table "Settings not marked default" (element, setting, value) for every setting with `isDefault: false`.
- Report honestly. A test you could not run is "NOT RUN", never PASS.

## A. Polish (applies to both themes)

**A1. Hero fits above the first room; no duplicate title.**
- Remove the small uppercase eyebrow. The site name appears once above the first room: the header wordmark.
- At 1440×900 and scrollY=0, the whole **intro card** (the first room's card) is inside the viewport. At 390×844 and scrollY=0, the intro card's top edge is ≤ 620 px and its first line of text is fully visible.
- Targets: header + hero ≤ 300 px tall at 1440 wide, ≤ 260 px at 390 wide. First room top padding ≤ 32 px. H1 `clamp(32px, 4vw, 56px)`, one or two lines.
- **Bug to fix:** around 1024 px wide the hero headline is clipped at the left edge (only "glance" was visible). Find the root cause, fix it, say what it was in the PR. At 1024, 1280, 1440 and 390 px, in EN and SL: the H1 box lies fully inside the viewport (`left ≥ 0`, `right ≤ innerWidth`), `document.documentElement.scrollWidth ≤ innerWidth`, and the fixed element rail never overlaps hero text.

**A2. Wording.** Replace these strings (EN / SL). Gregor approved the first two rows; ⚑ rows are my proposals.

| key | EN | SL |
|---|---|---|
| hero | Seven basic questionnaire elements | Sedem osnovnih elementov vprašalnika |
| navigation (nav `aria-label`) | Elements | Elementi |
| subline | A closer look at the building blocks of a questionnaire. | ⚑ Pobliže spoznajte gradnike vprašalnika. (removed in Mark VII) |
| scroll cue | Explore the elements | ⚑ Raziščite elemente |

No visible or `aria` string anywhere may still say "question types" / "tipi vprašanj". Search all JSON, README and the footer.

**A3. Settings rows.** EN mode: the English name is the main label, then a muted line `in 1KA: <Slovenian name>` (key `inKa` = "in 1KA:"). SL mode: Slovenian name only, no English at all (Mark I test 2). 1KA notation (`IF (4) Q4 = [1]`, `IF→`, `Q4`) stays in both. The heading stays "Key 1KA settings / Ključne nastavitve 1KA".

**A4. Layout value follows the toggle.** On Single and Multi the "Layout / Postavitev" value reads: vertical → "Vertical" / "Navpično"; horizontal → "Horizontal below the question" / ⚑ "Vodoravno pod vprašanjem" (the cards give only the EN help wording; if you find the SL wording on a 1KA page, tell me, otherwise use mine). It changes live, in both languages and themes.

**A5. External link cluster, top right.** Replace the plain "1ka.si ↗" text next to the language and theme switches with three tiny **original** abstract inline-SVG glyphs, about 20 px drawn inside 44×44 targets: 1KA, 1KA Panel, CDI. Design them yourself (no logo copies; keep them simple, e.g. a speech-bubble-and-check for 1KA, a group-of-dots for Panel, a node-link mark for CDI). Each is an `<a target="_blank" rel="noopener noreferrer">` with `aria-label` and a tooltip showing the same text on hover and focus (CSS tooltip; a `title` is not enough). URLs were fetched on 11 Dec 2026 (HTTP 200):

| link | EN URL | SL URL | EN label | SL label |
|---|---|---|---|---|
| 1KA | `https://www.1ka.si/d/en` | `https://www.1ka.si` | 1KA | 1KA |
| 1KA Panel | `https://panel.1ka.si/en/` | `https://panel.1ka.si/` (its page is Slovenian; `/sl/` is a 404) | 1KA Panel | 1KA panel |
| CDI | `https://www.fdv.uni-lj.si/en/research/research-centres/department-of-sociology/centre-for-social-informatics` | `https://www.fdv.uni-lj.si/raziskovanje/raziskovalni-centri/oddelek-za-sociologijo/center-za-druzboslovno-informatiko` | Centre for Social Informatics (CDI) | Center za družboslovno informatiko (CDI) |

`www.1ka.si/d/en` is 1KA's English page (branded "OneClickSurvey"); Gregor approved it for EN. Add to every label " (opens in a new tab)" / ⚑ " (odpre se v novem zavihku)". The links change with the language without a reload.

**A6. Footer lines** (this overrides the verbatim lines in `mark1_spec.md` section 7 for this change only). Each name in square brackets is a link.

| key | EN | SL ⚑ |
|---|---|---|
| disclaimer | Unofficial beta demo, provided as is, without guarantees. For real surveys, use [1KA](https://www.1ka.si) or [1KA Arnes](https://1ka.arnes.si/index.php?lang_id=2). | Neuradna beta različica, na voljo takšna, kot je, brez jamstev. Za prave ankete uporabite [1KA](https://www.1ka.si) ali [1KA Arnes](https://1ka.arnes.si). |
| credit | Elements as implemented in [1KA](https://www.1ka.si), developed at the [University of Ljubljana](https://www.uni-lj.si/en), [Faculty of Social Sciences](https://www.fdv.uni-lj.si/en), [Centre for Social Informatics](the CDI EN URL above). | Elementi, kot so izvedeni v orodju [1KA](https://www.1ka.si), razvitem na [Univerzi v Ljubljani](https://www.uni-lj.si/), [Fakulteti za družbene vede](https://www.fdv.uni-lj.si/), [Centru za družboslovno informatiko](the CDI SL URL above). |

"Or" (not "and") because the two are alternatives; "Elements" matches the hero rename. Do not add claims about 1KA Arnes. Apply the same two lines (EN and SL, links as Markdown) in `README.md`, and change "question types" to "elements" there.

**A7. "default" tag.** Each setting has `isDefault` (boolean) in `data/specimens.json`; text stays in the i18n files, keyed by setting `key`. A subtle tag "default" / "privzeto" (1KA's own word) sits next to the value pill, in both themes. Set `isDefault: true` **only** for the five rows marked ✓ in section A8; every other row is `false` (never guess). A `defaultWhen: "vertical"` field makes Single's Layout tag appear only while the layout is vertical.

**A8. Basic / Advanced settings toggle on every info card.** A pill pair above the settings list: EN "Basic" / "Advanced", SL "Osnovno" / "Napredno" (1KA's own tab names), group label ⚑ "Settings level" / "Raven nastavitev". Default Basic. `button aria-pressed`, keyboard operable, state kept across language/theme switches and re-renders. Basic shows the rows marked B, Advanced shows B plus the rows marked A (max 6 rows). Names and values below are as shown in Gregor's 1KA editor (the "Napredno" tab); EN names are my translations ⚑ unless noted. Checkbox rows show a value pill "Off" / ⚑ "Izklopljeno" when unticked; dropdown values: Ne = No, Brez = None, Privzeto = Default.

| element | level | SL name (1KA) | EN name ⚑ | value (SL / EN) | isDefault |
|---|---|---|---|---|---|
| intro | B | Črta za nagovorom | Line after label | Privzeto / Default | ✓ |
| intro | B | Vprašanje je obvezno | Question is mandatory | (no value) | |
| intro | A | Skrij vprašanje za respondente | Hide question for respondents | Izklopljeno / Off | |
| intro | A | Časovne nastavitve (Timer) | Timer settings | Brez / None | |
| intro | A | Zaklenjeno vprašanje za urejanje | Question locked for editing | Izklopljeno / Off | |
| single | B | Postavitev | Layout | follows the toggle (A4) | ✓ only while vertical |
| single | B | Razvrsti odgovore | Randomise answers | Fiksno / Fixed | |
| single | B | Ordinalna / Nominalna | Ordinal / Nominal | (no value) | |
| single | A | Več stolpcev | Multiple columns | Ne / No | |
| single | A | Predizbran odgovor | Pre-selected answer | Ne / No | |
| single | A | Prikaz rezultatov | Show results | Izklopljeno / Off | |
| multi | B | Opomba za respondente | Note for respondents | Možnih je več odgovorov / Several answers possible | |
| multi | B | Postavitev | Layout | follows the toggle (A4) | |
| multi | A | Omejitev izbire maksimalnega števila možnih odgovorov | Limit the maximum number of answers | Ne / No | |
| multi | A | Omejitev izbire minimalnega števila možnih odgovorov | Limit the minimum number of answers | Ne / No | |
| multi | A | Skrij izbirne gumbe | Hide choice buttons | Izklopljeno / Off | |
| grid | B | Število odgovorov - vodoravno | Number of answers – horizontal | 3 | |
| grid | B | Ponovi naslovno vrstico | Repeat header row | Ne / No | ✓ (Gregor confirmed) |
| grid | A | Prilagoditev tabele na računalniku | Table adaptation on computer | Privzeto / Default | ✓ |
| grid | A | Prilagoditev tabele na mobilni napravi | Table adaptation on mobile device | Privzeto / Default | ✓ |
| grid | A | Predizbran odgovor | Pre-selected answer | Ne / No | |
| text | B | Velikost | Size | follows the 1/3-line toggle | |
| text | B | Širina | Width | 60 | |
| text | B | Oken | Number of fields | 1 | |
| text | A | Seznam odgovorov pod vprašanjem | List of answers under the question | Izklopljeno / Off | |
| text | A | Onemogočeno vprašanje | Disabled question | Izklopljeno / Off | |
| text | A | Skrij vprašanje za respondente | Hide question for respondents | Izklopljeno / Off | |
| number | B | Polje za enoto | Unit field | Na desni / On the right | |
| number | B | Št. celih mest / Št. decimalnih mest | Number of whole places / decimal places | 4 / 0 | |
| number | B | Min / Max | Min / Max | (no value) | |
| number | A | Skrij vprašanje za respondente | Hide question for respondents | Izklopljeno / Off | |
| number | A | Časovne nastavitve (Timer) | Timer settings | Brez / None | |
| number | A | Zaklenjeno vprašanje za urejanje | Question locked for editing | Izklopljeno / Off | |
| if | B | Operator | Operator | IF (4) Q4 = [1], z operatorji AND, AND NOT, OR, OR NOT / IF (4) Q4 = [1], combined with AND, AND NOT, OR, OR NOT | |
| if | B | Prikaži vsebino pogoja | Show condition content | Glede na pogoj · Vedno · Nikoli / Depending on condition · Always · Never | |
| if | B | Nadaljevalni pogoj | Follow-up condition | IF→ pri odgovoru / IF→ on an answer option | |
| if | A | none: show the note | | ⚑ "Nastavitve pogoja v 1KA nimajo zavihka Napredno." / "1KA's condition settings have no advanced tab." | |

Rows that were Basic in Mark I and are now Advanced: intro "Skrij vprašanje…", multi "Omejitev…maksimalnega…", grid "Prilagoditev tabele…" (1KA files them under Napredno). Single's "Layout" is ✓ because `content_cards.md` line 58 says "Vertical (default)"; Gregor confirms. Row order inside a card is the table order.

**A9. Element icons replace the dots.** The right-hand dot rail becomes seven small original inline-SVG icons (24 px viewBox, one stroke weight, rounded caps), one per element, in room order: intro = text lines over a hairline; single = ring with a dot; multi = two ticked boxes; grid = 3×3 cells; text = field with a caret; number = digit glyph; IF = fork with an arrow. Each is a link (as now) with `aria-label` = the element's title in the current language, a tooltip on hover and focus, 44×44 target, and the existing scroll-to-room behaviour and hash update. The room in view gets `aria-current="true"` (IntersectionObserver) and a clearly visible active state. Midnight: flat glyphs, active = filled `--glow` plate with white glyph. Omega: glass chips with glow. Below 1100 px the rail is a horizontal row of the same icons.

## B. Mark II: theme switch and the Omega theme

**B1. Switch.** A pill pair next to the language switch: EN "Midnight" / "Omega"; SL "Polnoč" / "Omega" (group label ⚑ "Theme" / "Tema"). Default **Midnight**. Sets `data-theme="omega"` on `<html>` (absent = Midnight). Keyboard accessible, `aria-pressed`, no page reload. No `localStorage`.
**Deep link.** Extend the existing hash scheme with an optional last segment `omega`: `#sl/omega`, `#en/grid/omega`. No segment = Midnight, so Mark I links like `#sl/grid` still work. `setHash`, the brand link, the nav links, `switchLanguage` and `readHash` must all keep the theme segment; `hashchange` switches theme without losing answers. Nothing else goes in the hash.

**B2. Art direction: "excessive sci-fi makeup on a supermodel", legible.** Space-age multi-level glass: Windows Vista Aero translucency plus Apple iOS liquid glass, overloaded. Use exact values below, and spend your own artistry beyond them.
- **Backdrop (deep space), five layers behind everything, `position: fixed`:** (1) `#04060F` void; (2) three large blurred radial nebula gradients (violet `#5B3DF5`, magenta `#FF4FD8`, cyan `#38E1FF`, each ≤ 35 % alpha) drifting by `transform` only, 90–140 s loops; (3) slow aurora ribbon (two stretched conic/linear gradients, `mix-blend-mode: screen`, `transform` + `opacity`, 40–60 s); (4) a `<canvas>` starfield with 3 parallax depths (about 140 / 70 / 30 stars, DPR capped at 1.5, parallax from scroll and pointer ≤ 24 px); (5) a faint vignette. Brightest backdrop pixel behind any text must stay at or below relative luminance 0.12.
- **Pane anatomy (3 levels deep).** Level 0 is the page; level 1 is large panes (header bar, specimen card, info panel); level 2 is chips, pills and inputs inside them. A pane has: fill `rgba(255,255,255,.07)` over a dark tint `rgba(10,16,48,.55)`; `backdrop-filter: blur(24px) saturate(180%) brightness(1.08)` (blur 28 px max); a 1 px **refraction rim** (gradient border via mask: bright top-left `rgba(255,255,255,.55)`, fading to cyan/violet bottom-right); a **specular highlight** (`::before`, `linear-gradient(135deg, rgba(255,255,255,.35), transparent 38%)`, `mix-blend-mode: soft-light` or `screen`); **inner glow** `inset 0 0 40px rgba(120,160,255,.18)`; **chromatic fringing** (a 1 px magenta offset on the left and a 1 px cyan offset on the right edge via box-shadow, ≤ 35 % alpha); a deep drop shadow `0 30px 80px rgba(0,0,0,.6)`. Optional Chromium-only SVG `feDisplacementMap` edge refraction on the specimen card, with fallback.
- **Pointer-reactive light.** On `pointermove` over a pane, set `--mx`/`--my` (rAF-throttled, only the hovered pane) and draw a radial sheen (`rgba(255,255,255,.22)` → 0 at 220 px) in its highlight layer. Not on touch (`hover: none`).
- **Glass controls (no `backdrop-filter` on them, fake glass with gradients and shadows).** Radios and checkboxes: 22 px glass beads with a rim and a lit dot/tick in the cyan→violet gradient when selected (never colour alone: the tick or dot stays). Pill toggles: a glass track with a sliding glass thumb (`transform` only). Text inputs: recessed glass with an inner shadow, a cyan rim and glow on focus. Light catches on hover and focus (rim brightens, sheen sweeps once, 400 ms). The grid table is a glass sheet with softly lit zebra rows. The IF reveal unfolds as a glass layer sliding in, with a one-time light sweep.
- **Palette (tokens):** `--o-void #04060F`, `--o-deep #0A1030`, `--o-violet #5B3DF5`, `--o-cyan #38E1FF`, `--o-magenta #FF4FD8`, `--o-amber #FFC86B` (one rare accent), `--o-ink #F4F7FF`, `--o-ink-2 #BFC9F2`. 1KA blue `#1E88E5` appears only as a small accent (the 1KA link glyph, selected-toggle edge).
- **Type.** Self-hosted, OFL only. Headings and UI: add one display face, recommended Space Grotesk (variable, latin + latin-ext), or another OFL face you prefer; body stays Source Sans 3; Fraunces may stay for the hero and hooks. Add the licence text to `assets/fonts/OFL.txt` and name the new font in the footer licence line (EN/SL) and in the PR. Use `font-display: swap`; do not preload more than 2 files.
- **Motion rules.** Only `transform` and `opacity` animate (plus `background-position` on gradients only if it cannot be done otherwise; say so). Ambient loops ≥ 20 s, UI transitions 180–450 ms with `cubic-bezier(.2,.8,.2,1)`. Switching theme crossfades in ≤ 400 ms.

**B3. Legibility, accessibility.**
- Every text-on-glass pair meets WCAG 2.2 AA: ≥ 4.5:1 for text under 24 px, ≥ 3:1 for large text and for UI parts (control rims, focus ring, icons). Measure against the worst case (the brightest backdrop sample behind that element after the pane tint), not against the pane colour alone.
- Focus ring in Omega: 2 px `#FFFFFF` ring, 2 px offset, plus a cyan outer glow; visible on every control, link and icon. Hit targets ≥ 44×44.
- `prefers-reduced-motion: reduce`: no ambient motion (nebula, aurora, stars static, no parallax, no sheen sweep), canvas drawn once and stopped, transitions become fades ≤ 100 ms. Live changes of the setting also apply to the running page, without reload.
- `forced-colors: active` and no `backdrop-filter` support: `@supports not (backdrop-filter: blur(1px))` panes become solid `rgba(10,16,48,.94)`; rims stay.

**B4. Performance budget.** 60 fps target on a mid laptop (integrated GPU, 1440×900). At any moment at most **4 elements** with `backdrop-filter` are intersecting the viewport (header, element rail, the room's card, the room's info panel; use `content-visibility`/no filter on off-screen rooms). Nothing inside a card uses `backdrop-filter`. Canvas: one 2D canvas, one rAF loop, `document.hidden` pauses it, `IntersectionObserver` is not needed, resize debounced 150 ms. No layout-triggering animation. Omega JS ≤ 12 kB, Omega CSS ≤ 40 kB (unminified, count it in the PR). Midnight theme must not start the canvas or load any Omega work: `omega.js` does nothing until the theme is Omega.

## C. Acceptance tests (PASS/FAIL each, in the PR)
**Mark I tests 1–11 must pass in both themes** (EN and SL where they say so), with these changes: test 2 also covers the new strings (no English in SL anywhere, links and tooltips included); **test 11** now reads: each info card shows its SL 1KA type name, a Basic/Advanced toggle; Basic shows 2–3 rows and Advanced up to 6 rows exactly as the table in A8; the footer matches A6, every named link goes to its URL.

| # | Test (pass = all true) |
|---|---|
| M1 | **Hero.** At 1440×900 and 390×844 the A1 numbers hold in EN and SL. The site name text exists once above the first room. At 1024, 1280, 1440, 390: H1 inside the viewport, no horizontal scroll, rail not overlapping. Same in Omega. |
| M2 | **Wording.** The A2 strings show; a text search of the rendered page (EN and SL, both themes) finds no "question types" / "tipi vprašanj". |
| M3 | **Settings names.** EN: English main + muted "in 1KA: …" on every row. SL: Slovenian only; no English text in any settings row. Same in Omega. |
| M4 | **Layout value.** Single and Multi: toggle Horizontal → value "Horizontal below the question" (SL ⚑ text), back → "Vertical"; selected answers stay. |
| M5 | **Link cluster.** Three links with the correct URL per language (read `href` in EN, switch to SL, read again, compare with A5); each has an `aria-label` and a tooltip on hover and keyboard focus, in both languages; focus ring visible; Tab order is language → theme → links; the network log shows zero requests to other hosts and no icon files. |
| M6 | **Footer.** Disclaimer and credit equal A6 in EN and SL; every link in them has the right URL; "or" is used; README has the same lines. |
| M7 | **Default tag.** Exactly 5 setting rows carry a default tag (single's only while vertical); the tag text is "default"/"privzeto"; no other row has one. `data/specimens.json` has `isDefault` on every setting. |
| M8 | **Settings level.** Toggle works with mouse and keyboard on all 7 cards; row counts match A8; state survives language and theme switches and a grid PC/Phone toggle. IF Advanced shows the note. |
| M9 | **Element icons.** Seven SVG icons in room order; each has the element's title as `aria-label` (EN/SL) and a tooltip on hover and focus; click scrolls to the room and updates the hash; the room in view has `aria-current="true"` and a visible active state; keyboard Tab/Enter works; no `<img>` or external icon. |
| O1 | **Switch and deep link.** Default load is Midnight. Click Omega: look changes, no reload, answers and toggles kept. Load `#sl/omega` and `#en/grid/omega`: Omega, right language, scrolled to the room. Load `#sl/grid`: Midnight. Switching language keeps the theme and the hash segment. |
| O2 | **Glass anatomy.** In Omega, header, specimen card and info panel each have a computed `backdrop-filter` with blur 20–28 px, a rim, a highlight layer and an inner glow; the backdrop has the five layers of B2; the starfield canvas exists. |
| O3 | **Contrast.** Sample the page background at ≥ 5 points behind body text, headings, muted text, controls and the toggles in Omega; every pair meets B3. Report the lowest ratio found. |
| O4 | **Reduced motion.** With `prefers-reduced-motion: reduce`: no `animation` or `transition` longer than 100 ms is running, canvas draws once (no rAF loop), parallax and sheen do nothing. |
| O5 | **Performance.** Count elements with `backdrop-filter` intersecting the viewport at 5 scroll positions: ≤ 4. `document.hidden` pauses the canvas (log or counter proves it). Midnight theme runs no canvas and no Omega JS. Where you can, record frame times at 1440×900 and say how. |
| O6 | **Fallbacks and keyboard.** With `backdrop-filter` forced off, Omega is still readable (O3 numbers hold). Every control and icon is reachable by Tab with a visible ring; arrow keys move within radio groups. |
| O7 | **Midnight parity.** Midnight screenshots at 1440 and 390 px, EN and SL, match Mark I except the A-items (state which differences you saw). `style.css` changes only for A-items. |
| O8 | **Hard rules.** A search of the repo finds no `innerHTML`, `eval`, `new Function`, `localStorage`, `sessionStorage`, `document.cookie`, `outerHTML`, `insertAdjacentHTML`, or external URL used as a resource; no logo files, no screenshots of 1KA in the repo. |

Put screenshots of Midnight and Omega (1440 and 390 px, EN) in the PR description or as PR attachments, not in the repo.
