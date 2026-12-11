# Mark I spec: 1KA First Look / 1KA na prvi pogled

**What it is.** A static, bilingual (EN/SL) gallery of 7 1KA question types, re-imagined to look better than 1KA itself. It is mostly to admire, with a few live toggles. Public and open source, browser-only, no upload, no backend, hosted on GitHub Pages.

**Read with:** `docs/content_cards.md` (all text and facts) and `docs/design_brief.md` (look and motion).

## 1. File layout (exact)
```
index.html
style.css
app.js
data/specimens.json          # structure only, no user-facing text
data/i18n/en.json            # all EN strings
data/i18n/sl.json            # all SL strings, same keys as en.json
assets/fonts/*.woff2 + OFL.txt   # Fraunces, Source Sans 3 (self-hosted)
README.md  LICENSE  LICENSE-content.md
docs/                        # mark1_spec.md, content_cards.md, design_brief.md (read-only for the coder)
# The kit's reference_captures/ folder is a private design reference. It is NOT part of the repo and must not be committed.
```

`fetch()` of the JSON needs a web server. GitHub Pages provides one. For local testing, run `python -m http.server` in the repo folder, or use the Live Preview extension. Double-clicking `index.html` will **not** load the JSON. Embedding the JSON in a `<script type="application/json">` block is an acceptable alternative if the coder prefers it, as long as the data stays separate from the logic.

## 2. Data model
`data/specimens.json`:
```json
{
  "specimens": [
    { "id": "intro",    "type": "label",        "slType": "Nagovor",                   "toggles": [] },
    { "id": "single",   "type": "single",       "slType": "Kategorije – en odgovor",   "options": 4, "toggles": ["layout"] },
    { "id": "multi",    "type": "multi",        "slType": "Kategorije – več odgovorov","options": 5, "note": true, "otherText": true, "toggles": ["layout"] },
    { "id": "grid",     "type": "grid",         "slType": "Tabela en odgovor",         "rows": 3, "cols": 3, "toggles": ["device"] },
    { "id": "text",     "type": "text",         "slType": "Besedilo",                  "lines": 3, "toggles": ["lines"] },
    { "id": "number",   "type": "number",       "slType": "Število",                   "wholeDigits": 4, "decimals": 0, "unit": "none", "toggles": [] },
    { "id": "if",       "type": "condition",    "slType": "Pogoj (IF)",                "driver": "single", "showWhen": 1, "revealed": "single", "revealedOptions": 5, "revealedOtherText": true, "toggles": [] }
  ]
}
```
- **i18n keys:** `ui.*` for chrome and `spec.<id>.{title,hook,what,when,stem,options[],rows[],cols[],note,unit,revealed}`. Settings live in `spec.<id>.settings[]`, each entry `{nameSl, nameEn, value}`. Every string comes from `content_cards.md`.
- **Missing key:** show the EN string and log `console.warn`.

## 3. Specimen behaviours
All inputs are real and interactive. Nothing is saved or sent.
1. **Intro:** text only. A thin hairline under it represents 1KA's "Črta za nagovorom".
2. **Single:** a vertical radio list; one choice. **Layout toggle** `Vertical | Horizontal`: Vertical ↔ Horizontal below the question. Both layouts are listed for this type in H2. The answer stays selected when switching.
3. **Multi:** checkboxes, any number, with the muted note under the stem. The last option is "Other (please specify)" with a text box beside it, as in 1KA. Typing or clicking in the box ticks that option. **Layout toggle** `Vertical | Horizontal`: Vertical ↔ Horizontal below the question. Both layouts are listed for this type in H3, and the SL editor shows "Postavitev: Navpično" (S-03 osnovno). Ticked boxes stay ticked when switching.
4. **Grid (hero):** toggle `PC | Phone`.
   - PC: a true `<table>`. Rows are items and columns are options, with zebra rows and one radio per row.
   - Labels (v4): "How much do you agree with the following statements?" Rows: I slept well last night · I feel rested right now · I'm looking forward to today. Columns: Disagree · Neither agree nor disagree · Agree. The SL is in content_cards.md §4.
   - Long column headers wrap onto two lines inside their column. Nothing is shortened, cut off or scrolled horizontally.
   - Phone: the same rows, unfolded. Each item becomes its own heading plus a vertical radio list, separated by hairlines, inside a phone-shaped frame 390 px wide. The long middle option label wraps within the frame.
   - **Answers carry over between modes.**
   - Animate the switch (FLIP, about 450 ms). Under reduced motion, cross-fade instead.
   - On real screens ≤600 px wide, default to Phone.
5. **Text:** a textarea with 3 rows. **Size toggle** `1 line | 3 lines` changes the height (H5: "different widths and sizes (from 1 to 30 lines)"). The typed text is kept when switching.
6. **Number:** the example is "In what year were you born?". There is no unit label for this example; the demo's number question had one, "Besedilo oznake enote". Accept at most 4 whole digits and 0 decimals, as in the demo settings. If the value exceeds that, show a soft inline hint; never block input.
7. **IF:**
   - Repeats the single-answer question (its own instance, the same stem and options).
   - Choosing option 1 ("Coffee") reveals the follow-up on the same page with the reveal animation. Any other option hides it.
   - The follow-up is a single-answer question in the "slow morning" theme with 5 options. The last is "Other (please specify)" with a text box (content_cards.md §7). The demo's Q14 is a Nagovor text; see the ⚑ alternative in content_cards.md.
   - Above it, a small mono badge shows 1KA's real notation: `IF (1) Q1 = [1]`. Keep the 1KA format `Q… = [n]`, not `==`.
   - Live 1KA does exactly this: a same-page reveal, hidden again on another option, verified 11 Dec 2026.
Toggles in total: layout on single, layout on multi, PC | Phone on the grid (hero), and 1 line | 3 lines on text. The IF reveal is driven by answering. Each toggle is a pair of `<button aria-pressed>` controls.

## 4. Language switch
- The `EN | SL` pill sits in the header. The default comes from `navigator.language` (`sl*` gives SL, anything else EN).
- Switching re-renders all text in place and keeps the current answers.
- It also sets `<html lang>`.
- **Deep link (trivial, include it):** `#sl` / `#en`, and optionally `#sl/grid`, which scrolls to that room. Nothing else goes in the hash.
- No localStorage is needed.

## 5. Acceptance tests (click-through)
1. Open the live page at 1440 px. 7 rooms appear in order: intro, single, multi, grid, text, number, IF. There are no console errors.
2. Click **SL**. Every visible string changes to Slovenian, including the settings rows and the footer, with no English left over. Click **EN** to go back. Answers already given stay selected.
3. **Grid:** select "I slept well last night" = "Neither agree nor disagree" and "I'm looking forward to today" = "Agree". Click **Phone**. The table unfolds into 3 stacked statements, and the same 2 answers are still selected. Click **PC**, and it is a table again with the answers kept. In both modes, and in EN and SL, the middle label ("Neither agree nor disagree" / "Niti se strinjam niti se ne strinjam") is fully visible, wrapping if needed, with no cut-off text and no horizontal scrollbar.
4. Resize the window to 390 px wide. The grid shows the Phone form by default, every room is one column, and there is no horizontal scrollbar.
5. **IF:** choose option 1 ("Coffee"). The follow-up question appears below with the animation, and a screen reader announces it (aria-live). Choose option 2, and it disappears.
6. **Selections:** in **Multi**, tick 3 boxes, then untick 1, and 2 stay ticked. In **Single**, choosing a second option deselects the first.
7. **Layout toggle:** in **Single**, choose "Coffee", then click **Horizontal**. The four options move into one row below the question, and "Coffee" stays selected. Click **Vertical** to go back. Tick "Shower" in **Multi** and repeat: the layout switches and both ticks stay.
8. **Keyboard only:** Tab reaches every control, the language switch and the toggles, and the focus ring is always visible. Arrow keys move within radio groups.
9. **Number:** type `1990`, and no hint appears. Type a 5th digit, `19901`. A soft hint appears (at most 4 digits) and nothing crashes. Correct it back to `1990`, and the hint disappears.
10. **Text size toggle:** type a sentence, then click **1 line**. The box shrinks to one line and the text is kept. Click **3 lines**, and it grows back with the text kept.
11. **Reduced motion and cards:** turn on the OS setting "reduce motion" and reload. There is no sliding or unfolding, only fades. Each info card shows its SL 1KA type name and 2–3 settings, matching `content_cards.md`. The footer shows the beta-demo disclaimer from section 7, with "1KA" linking to https://www.1ka.si.

## 6. Not in Mark I
- Block (Blok) and loop (Zanka): candidates for Mark II.
- Any other 1KA type (dropdown, slider, multiple-answer table, …).
- Validation and mandatory reminders.
- Themes and colour switchers. Coded-data and variable preview. Package badges.
- Machine-translation drop-in, analytics, cookies, a backend.
- Any call to 1KA servers. Any upload.

## 7. Legal lines (put in the footer and the README)
- **Disclaimer:**
  - EN: "Unofficial beta demo, provided as is, without guarantees. For real surveys, use 1KA." with "1KA" linking to https://www.1ka.si.
  - SL: "Neuradna beta različica, na voljo takšna, kot je, brez jamstev. Za prave ankete uporabite 1KA." ⚑ with "1KA" linking to https://www.1ka.si.
- **Credit:**
  - EN: "Question types as implemented in 1KA (https://www.1ka.si), developed at FDV, University of Ljubljana."
  - SL: "Tipi vprašanj, kot so izvedeni v orodju 1KA (https://www.1ka.si), razvitem na FDV, Univerza v Ljubljani."
- **Licensing (Gregor's decision, 11 Dec 2026):**
  - MIT for the code (`LICENSE`).
  - CC BY 4.0 for the text content (`LICENSE-content.md`).
  - Fonts under OFL 1.1.
  - No 1KA screenshots and no 1KA logo in the repo.
