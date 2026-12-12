# Design brief: 1KA First Look / 1KA na prvi pogled (Mark I)

**North star.** A night-time luxury boutique. Each question sits alone under a soft light on a dark stage, like a watch in a vitrine. It's calm, expensive-looking and slow to the eye. The test: Gregor would project it in a lecture, and colleagues would send the link around without being asked.

## 1. Palette
Contrast ratios below were computed with the WCAG formula.

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--stage` | `#0B1220` | Page background (deep night navy) | — |
| `--stage-2` | `#121B2E` | Raised panels, the specimen "plinth" | — |
| `--ink-hi` | `#FFFFFF` | Headings on stage | 18.7 : 1 on #0B1220 |
| `--ink` | `#C9D2E0` | Body text on stage | 12.3 : 1 |
| `--glow` | `#1E88E5` | **1KA blue**: focus rings, selected states, the one accent | 5.1 : 1 on #0B1220 (AA for text) |
| `--glow-soft` | `#8FC3F5` | Links and small accents on stage | 10.1 : 1 |
| `--paper` | `#FFFFFF` | The specimen "card" (the questionnaire surface, lit) | — |
| `--paper-ink` | `#0E1726` | Text on the card | 16.8 : 1 on #F6F7FB |
| `--paper-muted` | `#5B6475` | Notes on the card ("Možnih je več odgovorov") | 5.96 : 1 on white |
| `--zebra` | `#F1F8FD` | Alternating grid rows (1KA's own value) | text 16.8 : 1 |
| `--blue-text` | `#1360A4` | Blue *text* on white (1KA CSS uses it) | 6.5 : 1 on white |

Never use `#1E88E5` for small text on white: it gives only 3.68 : 1, which fails AA.

## 2. The 25 % 1KA DNA (verified from the live preview, 11 Dec 2026)
Computed styles from https://www.1ka.si/a/07a119b1&preview=on:
- **Blue:** headings, the "Naslednja stran" button and the logo accent are `#1E88E5`. Radio and checkbox icons are `#42A5F5`.
- **Text:** body `#333333`.
- **Grid zebra:** `#F1F8FD`.
- **Font:** Source Sans Pro. The question title is 20 px / 600.
- **Logo:** `https://www.1ka.si/public/img/logo/1ka_logo_slo.svg`, using fills `#1E88E5` and `#707070`.

How the DNA shows:
1. 1KA blue is the **only** accent colour.
2. The body font is **Source Sans 3**, the open successor of 1KA's Source Sans Pro.
3. Specimens keep 1KA's real structure: vertical radio lists, zebra rows in the grid, the unit label next to the number box (1KA's number type supports it; the year-of-birth example shows none), and the note under the multi-answer stem.
4. Every specimen card shows the real SL 1KA type name as a small caption (e.g. `Kategorije – en odgovor`), in tabular figures.

Do **not** use the 1KA logo. It belongs to FDV. Name 1KA in text only, with a credit link.

## 3. Type
Both families are free under the SIL Open Font License (OFL), per the `google/fonts` METADATA.pb files checked on 11 Dec 2026. Self-host them as woff2 in `assets/fonts/`, with no Google Fonts CDN call. Include the OFL text in `assets/fonts/OFL.txt`.

- **Display: Fraunces** (variable; opsz, wght, SOFT). Use it for specimen titles and the hero, at weight 300–400, optical size high, tight tracking (−0.02em). This is the luxury voice.
- **Text and UI: Source Sans 3**, weights 400, 600 and 700. Use it for all survey content and UI.
- **Scale:** 1.25 ratio, 16 px base: 12.8 · 16 · 20 · 25 · 31 · 39 · 61 (hero, with clamp()). Line height 1.5 for body, 1.1 for display.

## 4. Spacing, shape, depth
- **Spacing:** a 4 px base. Scale 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96 · 128. Be generous: each specimen gets at least 96 px of air on desktop.
- **Shape:** card radius 20 px, controls 10 px, pills 999 px.
- **Depth:** one soft "spotlight". A radial gradient behind the card (`radial-gradient(60% 50% at 50% 35%, rgba(30,136,229,.18), transparent)`), plus shadow `0 30px 80px rgba(0,0,0,.45)`. No other shadows.
- **Controls are re-drawn, not default:**
  - Radios are 22 px rings. When selected, the ring fills with 1KA blue and the inner dot scales in.
  - Checkboxes have a 6 px radius, and the tick is drawn with stroke-dashoffset.
  - Inputs have a 1 px hairline that becomes a 2 px blue ring on focus.
  - The whole answer row is clickable and highlights on hover. 1KA's mobile behaviour does the same; per H8, "the entire answer box is coloured when you click/tap".

## 5. Motion
- Animate only `transform` and `opacity`, at 60 fps, 180–320 ms. Easing `cubic-bezier(.2,.8,.2,1)`.
- **Entrance:** cards rise 12 px and fade in when scrolled into view (IntersectionObserver), staggered 60 ms.
- **The two hero moments** get the only longer animations, about 450 ms:
  - The PC→phone grid toggle: the table "unfolds" into stacked items (FLIP technique).
  - The IF reveal: the revealed question slides open and its glow pulses once.
- `@media (prefers-reduced-motion: reduce)`: no movement, only 0–120 ms opacity changes.
- No parallax, no scroll-jacking, no autoplay loops.

## 6. Layout
- **Header:** a slim bar holding the wordmark "1KA First Look" in Fraunces (SL "1KA na prvi pogled"), the EN | SL pill switch, and a "1ka.si ↗" link.
- **Hero:** one line, "Seven ways to ask. One glance each." (SL ⚑ in i18n) and a scroll cue (the subline was removed in Mark VII).
- **Gallery:**
  - The 7 specimens run as a vertical sequence of full-width "rooms", one specimen per room.
  - On ≥1100 px each room has two columns: the specimen card on the left (about 7/12, max 640 px wide) and the info card on the right (5/12).
  - Below 1100 px the info card stacks under the specimen.
- **Index:** a sticky dot-nav (7 dots with tooltips) on the right on desktop; a horizontal chip row on mobile.
- **Info card:**
  - Type caption (SL 1KA name), title, then the hook in Fraunces.
  - "What it is" and "When to use" (one sentence each).
  - "Key 1KA settings": 2–3 rows. Each row shows the setting name in SL with the EN in muted text, and its value as a pill.
- **Live toggles:** small pill pairs set in Source Sans 3 600, placed at the top-right corner of the specimen card. There are three:
  - `Vertical | Horizontal` on single and multiple choice.
  - `PC | Phone` on the grid, the hero.
  - `1 line | 3 lines` on text.
  - The active pill is filled with 1KA blue and has white text, or `--blue-text` fill if contrast is an issue.
  - When the layout changes, the options glide to their new positions (FLIP, about 300 ms).
  - No screenshots of real 1KA are shown anywhere; visitors who want the real thing follow the 1ka.si link.
- **Footer:** the beta-demo disclaimer ("Unofficial beta demo, provided as is, without guarantees. For real surveys, use 1KA.", with 1KA linking to https://www.1ka.si), the credit to 1ka.si, and the licence. Exact EN/SL text is in mark1_spec.md section 7.

## 7. Accessibility (WCAG 2.2 AA)
- All colour pairs above meet AA.
- Focus is always visible: a 2 px `--glow` ring with a 2 px offset.
- Specimen inputs are real `<input>` elements with `<label>`, grouped in `<fieldset>`/`<legend>`.
- The toggles are `<button aria-pressed>`.
- The IF-revealed region uses `aria-live="polite"`.
- Full keyboard use: Tab, then Space/Enter, then arrow keys inside radio groups.
- `lang` on `<html>` switches with the language.
- Hit targets are at least 44 × 44 px on touch.
- Nothing relies on colour alone: a selected option also shows a filled dot or tick.

## 8. Responsive
- Breakpoints at 600 and 1100 px. Fluid type uses clamp().
- At 390 px wide, every room is one column, the card is full-bleed with 16 px margins, and the grid specimen shows its phone form by default.
- Test widths: 390 × 844 (phone), 768 (tablet), 1440 × 900 (desktop), and a projector at 1920 × 1080 (lecture use: text must stay readable from the back row, body ≥ 18 px at that size).
