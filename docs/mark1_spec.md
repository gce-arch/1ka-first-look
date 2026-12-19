# Spec: 1KA First Look / 1KA na prvi pogled

**What it is.** A static, bilingual (EN/SL) gallery of 7 basic 1KA questionnaire elements, re-imagined as an interactive showcase. Public and open source, browser-only, no upload, no backend, no cookies or web storage, hosted on GitHub Pages.

**Read with:** `docs/content_cards.md` (all copy, settings, and links) and `docs/design_brief.md` (palette and motion tokens).

## 1. File layout
```
index.html
style.css                        # Base + Midnight theme, responsive rules, forced-colors
omega.css                        # Omega theme (flat CSS, no nesting, scoped under html[data-theme="omega"])
app.js                           # Rendering, interactions, i18n, hash routing
omega.js                         # Omega backdrop & starfield runtime (loaded only when Omega is active)
data/specimens.json              # Structure and setting metadata only, no user-facing text
data/i18n/en.json                # All EN strings
data/i18n/sl.json                # All SL strings, same keys as en.json
assets/fonts/*.woff2 + OFL.txt   # Fraunces, Source Sans 3, Space Grotesk (self-hosted)
tests/e2e.mjs                    # Playwright click-through verification suite (not part of the site)
README.md  LICENSE  LICENSE-content.md
docs/                            # mark1_spec.md, content_cards.md, design_brief.md, mark2_brief.md
# reference_captures/ is NOT part of the repo and must never be added or committed.
```

`fetch()` of the JSON needs a local HTTP web server (`python3 -m http.server` in the repo directory). Double-clicking `index.html` via `file://` will not load the JSON.

## 2. Data model
`data/specimens.json`:
```json
{
  "specimens": [
    { "id": "intro",  "type": "label",     "slType": "Nagovor",                   "toggles": [] },
    { "id": "single", "type": "single",    "slType": "Kategorije – en odgovor",   "options": 5, "toggles": ["layout"] },
    { "id": "multi",  "type": "multi",     "slType": "Kategorije – več odgovorov","options": 6, "note": true, "otherText": true, "otherIndex": 4, "exclusiveIndex": 5, "toggles": ["layout"] },
    { "id": "grid",   "type": "grid",      "slType": "Tabela en odgovor",         "rows": 3, "cols": 3, "toggles": ["device"] },
    { "id": "text",   "type": "text",      "slType": "Besedilo",                  "lines": 3, "toggles": ["lines"] },
    { "id": "number", "type": "number",    "slType": "Število",                   "wholeDigits": 4, "decimals": 0, "min": 1906, "max": 2012, "unit": "none", "toggles": [] },
    {
      "id": "if", "type": "condition", "slType": "Pogoj (IF)", "driver": "single", "driverOptions": 5,
      "toggles": [], "levels": ["basic", "types"],
      "followUps": [
        { "key": "coffee", "showWhen": 1, "kind": "multi",  "options": 4, "otherText": true, "otherIndex": 2, "exclusiveIndex": 3 },
        { "key": "tea",    "showWhen": 2, "kind": "single", "options": 5, "otherText": true, "otherIndex": 4 },
        { "key": "water",  "showWhen": 3, "kind": "single", "options": 3, "otherText": true, "otherIndex": 2 }
      ]
    }
  ]
}
```
- **i18n keys:** `ui.*` for chrome/header/footer/validation and `spec.<id>.{title,hook,what,when,stem,options[],rows[],cols[],note,revealed,settingsTitle,settings}`. Settings live in `spec.<id>.settings` (`{nameSl, nameEn, value}`), paired with `level` and `isDefault` metadata in `specimens.json`.
- **No `"in 1KA:"` captions:** EN mode renders `nameEn` only (no Slovenian `"in 1KA:"` subtitle lines). SL mode renders `nameSl` only, with no English visible anywhere.
- **Default tag:** rows with `isDefault: true` (respecting `defaultWhen`) show a `"default"` / `"privzeto"` tag next to the value pill, **except** when the setting's value text itself is `"Default"` or `"Privzeto"` (in which case no duplicate tag is shown).
- **Missing key:** show the EN string and log `console.warn`.

## 3. Specimen behaviors and layout
All inputs are real and interactive. Nothing is saved or sent.

- **Typography & hierarchy:** All font sizes across the site are 10% larger than Mark I–IV (`17.6 px` root base, `19.8 px` at `>= 1600 px`), with the footer an extra 10% larger (`18.15 px` body / `16.94 px` footer manual link). Each specimen card's element name is a real `<h2>` title set in Fraunces serif at the same size as the info card's headline (`.hook`), with no pill or badge around it; the question stem stays bold below it. Each info card's section labels (`What it is`, `When to use`, `Key 1KA settings` / `Condition settings`) are `<h3>` elements.
- **Toggles and buttons:** Pill groups allow label wrapping where needed so nothing breaks awkwardly or overflows at 1440, 1280, 390, or 320 px.

1. **Introduction (`intro`):** text only (`"Good morning! A few quick questions about how your day begins. There are no wrong answers, so just answer as you like."`). A thin hairline below represents 1KA's `"Črta za nagovorom"`.
2. **Single answer (`single`):** 5-option vertical radio list: `Coffee · Tea · Water · Something else · None of the above` (SL `Kavo · Čaj · Vodo · Kaj drugega · Nič od navedenega`). `"None of the above"` / `"Nič od navedenega"` is always last. **Layout toggle** `Vertical | Horizontal` keeps the selected answer.
3. **Multiple answer (`multi`):** 6 checkboxes with the muted note `"Several answers possible"` / `"Možnih je več odgovorov"` under the stem: `Shower · Have breakfast · Exercise · Follow the news · Other (please specify) · None of the above` (SL `Se stuširam · Zajtrkujem · Telovadim · Spremljam novice · Drugo (dopišite) · Nič od navedenega`). `"Other (please specify)"` has an inline text box beside it; clicking or typing checks it. `"None of the above"` / `"Nič od navedenega"` is last and exclusive: ticking it clears all other ticks, and ticking or typing any other option clears it. **Layout toggle** `Vertical | Horizontal` preserves ticked answers.
4. **Single answer table (`grid`, hero):** toggle `PC | Phone`.
   - PC: a true `<table>` with zebra rows and one radio per row.
   - Labels: `"How much do you agree with the following statements?"` Rows: `I feel rested right now · I feel calm right now · I'm looking forward to the rest of my day` (SL: `Trenutno se počutim spočit/-a · Trenutno se počutim mirno · Veselim se preostanka dneva`). Columns: `Disagree · Neither agree nor disagree · Agree` (SL: `Se ne strinjam · Se niti strinjam niti ne strinjam · Se strinjam`).
   - Table row labels and column headers match the font size of answer labels in the Single and Multiple answer rooms (1em, scaled +10%), wrapping column headers onto two lines if needed with no cut-off text or horizontal overflow.
   - Phone: the same rows unfolded into stacked fieldsets using that same answer-label font size inside a 390 px frame. Defaults to Phone on screens `<= 600 px`.
   - Answers carry over between PC and Phone, animated with FLIP (~450 ms; fade under reduced motion).
5. **Text input (`text`):** a textarea with 3 rows default. **Size toggle** `1 line | 3 lines` updates `rows` while keeping typed text.
6. **Numeric input (`number`):** `"In what year were you born?"` / `"Katerega leta ste bili rojeni?"`. No placeholder (field starts empty). Allowed range is `1906–2012`, shown as a small hint `"Min. 1906, max. 2012"` / `"Min. 1906, maks. 2012"` below the field. Entering a year outside `1906–2012` displays a friendly message with `role="status"`: `"Please enter a year between 1906 and 2012."` (SL: `"Vpišite letnico med 1906 in 2012."`); input is never blocked. Info card Basic settings: `Integer digits / Decimal digits` (`4 / 0`), `Lower limit` (`1906`, SL `Min`), `Upper limit` (`2012`, SL `Max`), `Display limits` (`On`, SL `Prikaži meje pri izpolnjevanju`: `Vklopljeno`). No `Unit field` row.
7. **Condition (IF) (`if`):**
   - Repeats the 5-option single-answer drink question (`Coffee · Tea · Water · Something else · None of the above`).
   - **Option 1 (`Coffee` / `Kavo`) is preselected** on initial load, revealing its follow-up (`IF (1) Q1 = [1]`) in an `aria-live="polite"` region: a multiple-answer question `"What do you add to your coffee?"` / `"Kaj dodate kavi?"` (note `"Several answers possible"` / `"Možnih je več odgovorov"`) with options `Milk · Sugar · Other (please specify) · None of the above` (SL `Mleko · Sladkor · Drugo (dopišite) · Nič od navedenega`), where `"None of the above"` is last and exclusive and `"Other (please specify)"` has an inline text input.
   - **Option 2 (`Tea` / `Čaj`)** reveals `IF (2) Q1 = [2]`: single-answer `"What kind of tea do you usually drink?"` / `"Kakšen čaj običajno pijete?"` with 5 options: `Black tea · Green tea · Herbal tea · Fruit tea · Other (please specify)` (SL `Črni čaj · Zeleni čaj · Zeliščni čaj · Sadni čaj · Drugo (dopišite)`).
   - **Option 3 (`Water` / `Vodo`)** reveals `IF (3) Q1 = [3]`: single-answer `"What kind of water do you usually drink?"` / `"Kakšno vodo običajno pijete?"` with 3 options: `Still · Sparkling · Other (please specify)` (SL `Negazirano · Gazirano · Drugo (dopišite)`).
   - **Option 4 (`Something else` / `Kaj drugega`)** and **Option 5 (`None of the above` / `Nič od navedenega`)** have no follow-up and hide the revealed region.
   - Follow-up answers persist across driver switches, language switches, and theme switches.

## 4. Language, themes, header links, and accessibility
- **Language switch:** `EN | SL` buttons in the header with drawn US and SI flag backgrounds (`--flag-opacity: 0.5`). Each button has `aria-label` `"English"` (`lang="en"`) and `"Slovenščina"` (`lang="sl"`). Default follows `navigator.language` (`sl*` -> SL, else EN). Switching re-renders in place, sets `<html lang>`, and preserves all answers and toggle states.
- **Theme switch & default theme:** **Omega** is the default theme when `backdrop-filter` is supported (otherwise falls back to Midnight unless `/omega` is explicit in the hash). One palette icon button toggles Omega and Midnight without reloading, using a fixed `aria-label` (`"Theme"` / `"Tema"`) and `aria-pressed` (`"true"` in Omega, `"false"` in Midnight), with tooltip `"Theme: Omega"` / `"Theme: Midnight"` (SL `"Tema: Omega"` / `"Tema: Polnoč"`). `omega.css` is written flat (no CSS nesting) for older browsers. In Omega, question cards (`.specimen`) render as thick, beveled 3D glass tablets using cheap CSS layering (bright top-left / dark bottom-right inner bevels + extruded slab edge, curved top-third specular reflection, tight contact + deep ambient shadows, subtle chromatic edge fringe, and zero extra `backdrop-filter` layers), while on fine-pointer mouse devices they tilt smoothly up to `1.75°` via `requestAnimationFrame` with sliding specular light and return gently on leave (disabled under `prefers-reduced-motion`, touch screens, and while typing in a field). The right-side `.info` panel stays a quiet glass frame (faint ~3.5% white fill, 1 px hairline border with the same 24 px corner radius as the question card, and 5 px backdrop blur on the current room, with no glow, outer shadow, sheen, or hover/focus lift) so the glass tablet stands out clearly.
- **Deep links:** `#en` / `#sl`, optional room (`#sl/grid`), optional `/midnight` (`#sl/midnight`, `#en/grid/midnight`); legacy `/omega` segment is also accepted.
- **Header external links (4 typographic chips, `target="_blank"`, `rel="noopener noreferrer"`):**
  - **1KA:** tooltip `"1KA – OneClickSurvey"` (`https://www.1ka.si/d/en`) / `"1KA – EnKlikAnketa"` (`https://www.1ka.si`)
  - **1KA Panel:** tooltip `"1KA Panel"` (`https://panel.1ka.si/en/`) / `"1KA panel"` (`https://panel.1ka.si/`)
  - **CDI:** tooltip `"Centre for Social Informatics (CDI)"` (`https://www.fdv.uni-lj.si/en/research/research-centres/department-of-sociology/centre-for-social-informatics`) / `"Center za družboslovno informatiko (CDI)"` (`https://www.fdv.uni-lj.si/raziskovanje/raziskovalni-centri/oddelek-za-sociologijo/center-za-druzboslovno-informatiko`)
  - **WebSM:** tooltip `"WebSM"` (`https://websm.org/`)
  - Every header link and manual link appends `" (opens in a new tab)"` / `" (odpre se v novem zavihku)"`.
- **Official 1KA manual links:** `"More in the official 1KA manual"` / `"Več v uradnem priročniku 1KA"`. Cards 1–6 and the footer link to the question-types manual (`https://www.oneclicksurvey.com/d/help/manuals/question-types` / `https://www.1ka.si/d/pomoc/prirocniki/tipi-vprasanj`); the IF card links to the conditions user guide (`https://www.oneclicksurvey.com/d/help/user-guide/edit/questionnaire/conditions` / `https://www.1ka.si/d/pomoc/vodic-za-uporabnike/urejanje/vprasalnik/pogoji`).
- **Accessibility & responsiveness:**
  - First focusable element is a skip link (`"Skip to content"` / `"Preskoči na vsebino"`, visible on focus) moving focus to `<main id="main" tabindex="-1">`.
  - Every `id` in the DOM is unique (e.g. `#grid-title` on the `<h2>` card title and `#grid-question` on the `<h3>` question stem).
  - Tooltips clamp within the viewport so they are never cut off at 390 px or 320 px.
  - At 320 px, the header wraps cleanly onto three rows and the side rail shrinks (`39 px` tiles, `20 px` icons) with zero horizontal overflow.
  - `@media (forced-colors: active)` preserves visibly distinct selected radios, checkboxes, toggle pills, language buttons, and current rail icon in both themes.
  - Out-of-range numeric input sets `aria-invalid="true"`, and PC grid tables scroll horizontally inside `.grid-view` on narrow screens without mid-word breaks or page overflow.

## 5. Acceptance tests
Automated end-to-end tests live in `tests/e2e.mjs` (served locally and run in headless Chrome across both Omega and Midnight themes):
1. Seven rooms in order, no console errors.
2. SL mode shows zero English anywhere (including all tabs, IF follow-ups, number validation, skip link, tooltips, and labels); answers survive EN↔SL round trip.
3. Grid answers carry between PC and Phone, table and unfolded Phone labels use answer-label font size and wrap cleanly with no overflow.
4. 390 px and 320 px layouts fit cleanly with zero horizontal scroll; 320 px header and shrunk side rail fit inside viewport.
5. IF room: Coffee preselected with multi-answer follow-up (exclusive `"None of the above"`), Tea 5 options (Herbal/Fruit split), Water 3 options (no Flavored), options 4–5 show no follow-up, `aria-live="polite"` present.
6. Multi and IF coffee exclusive `"None of the above"` unticks and clears all others and the Other text, and disables (greys out, skipped by Tab) all other options and the Other field until it is unticked; `"None of the above"` is last wherever it appears.
7. Layout and text size toggles preserve answers/text; default tag is hidden when the setting value itself starts with `"Default"`/`"Privzeto"`.
8. Skip link is first on Tab and focuses `#main`; keyboard navigation reaches every control with visible focus ring; theme button keeps fixed `aria-label` + `aria-pressed`; language buttons have `aria-label` + `lang`; tooltips stay within viewport at 390 px.
9. Numeric input has no placeholder, shows the `"Min. 1906, max. 2012"` hint, and sets `role="status"` message when outside `1906–2012`; info card shows Lower limit `1906`, Upper limit `2012`, Display limits `On`, and no Unit field.
10. Unique DOM IDs, `h2` Fraunces card titles without pills/badges, `h3` info section labels, flat `omega.css` without nesting, `forced-colors: active` visible selection states, contrast audits (including `>= 4.5:1` for text inside Omega's quiet `.info` glass frame in `O2`/`N19` and all text inside Omega's glass `.specimen` cards in `G1`), reduced motion, US spelling, and hard-rule static checks, plus Mark VI regression tests `VI1`–`VI9`, Mark VII glass tablet & tilt tests `G1`–`G2`, and inspection & speed regression tests `I1`–`I3`.

## 6. Out of scope
- Block (Blok) and loop (Zanka) or any other 1KA question types (dropdown, slider, multiple-answer table, etc.).
- Mandatory question blocking or server-side validation.
- Coded-data and variable preview, package badges, analytics, cookies, storage, or calls to 1KA servers.

## 7. Legal and privacy lines (footer and README)
- **Disclaimer:**
  - EN: `Unofficial beta demo, provided as is, without guarantees. For real surveys, use [1KA](https://www.1ka.si) or [1KA Arnes](https://1ka.arnes.si/index.php?lang_id=2).`
  - SL: `Neuradna beta različica, na voljo takšna, kot je, brez jamstev. Za prave ankete uporabite [1KA](https://www.1ka.si) ali [1KA Arnes](https://1ka.arnes.si).`
- **Credit:**
  - EN: `Elements as implemented in [1KA](https://www.1ka.si), developed at the [University of Ljubljana](https://www.uni-lj.si/en), [Faculty of Social Sciences](https://www.fdv.uni-lj.si/en), [Centre for Social Informatics](https://www.fdv.uni-lj.si/en/research/research-centres/department-of-sociology/centre-for-social-informatics).`
  - SL: `Elementi, kot so izvedeni v orodju [1KA](https://www.1ka.si), razvitem na [Univerzi v Ljubljani](https://www.uni-lj.si/), [Fakulteti za družbene vede](https://www.fdv.uni-lj.si/), [Centru za družboslovno informatiko](https://www.fdv.uni-lj.si/raziskovanje/raziskovalni-centri/oddelek-za-sociologijo/center-za-druzboslovno-informatiko).`
- **Privacy:**
  - EN: `Your answers stay on this page only and are gone when you close it. **Nothing is saved or sent, and no cookies are used.**`
  - SL: `Odgovori ostanejo le na tej strani in izginejo, ko jo zaprete. **Nič se ne shrani ali pošlje, piškotkov ne uporabljamo.**`
- **Licensing:**
  - MIT for code (`LICENSE`), CC BY 4.0 for text content (`LICENSE-content.md`), SIL OFL 1.1 for Fraunces, Source Sans 3, and Space Grotesk (`assets/fonts/OFL.txt`).
  - No 1KA screenshots and no 1KA/FDV/UL/CDI logos in the repo.
